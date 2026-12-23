// One picture from the atom down to the quarks. The place in the middle is always the chosen proton or neutron.
import { BREAKS, NUCLEON, PION } from "../data/inside.js";
import { REST, SIDE } from "../physics/inside.js";

const FM = 1e-15;
const still = matchMedia("(prefers-reduced-motion: reduce)");
const smooth = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
const PULL_VIEW = 1.2; // half height in fm below which the strings are clear and the quark can be taken

// onPull(distance) while the reader drags the quark; onRelease() when it is let go; onZoom(half height in metres).
export function createZoom(canvas, { onPull, onRelease, onZoom }) {
  const ctx = canvas.getContext("2d");
  let scene = null; // { dots, nucleons, quarks: [stay, stay, pulled], distance, broken }
  let half = 1e-10; // half of the height of the picture, m
  let flight = null;
  let frame = 0;
  let brokeAt = 0;
  let held = false;
  let place = null;

  const colour = (name) => getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();
  const text = (words, x, y, name = "text", font = "12px", align = "center") => {
    ctx.font = `${font} system-ui, sans-serif`;
    ctx.textAlign = align;
    ctx.lineWidth = 3;
    ctx.strokeStyle = colour("panel");
    ctx.strokeText(words, x, y);
    ctx.fillStyle = colour(name);
    ctx.fillText(words, x, y);
  };
  const disc = (x, y, r, fill, line) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 7);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (line) { ctx.strokeStyle = line; ctx.stroke(); }
  };

  function quark(x, y, name, anti = false) {
    const paint = colour(name === "u" ? "nu-0" : "nu-1");
    ctx.lineWidth = 2.5;
    disc(x, y, 11, anti ? colour("panel") : paint, paint);
    ctx.font = "600 13px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = anti ? colour("text") : "#fff";
    ctx.fillText(name, x, y + (anti ? 6 : 4));
    if (anti) ctx.fillRect(x - 4, y - 7, 8, 1.5);
  }

  // A tube of the gluon field: as thick when long as when short.
  function string(x1, y1, x2, y2, t) {
    const length = Math.hypot(x2 - x1, y2 - y1);
    if (length < 1) return;
    const [cx, cy] = [(x2 - x1) / length, (y2 - y1) / length];
    ctx.lineCap = "round";
    ctx.strokeStyle = `${colour("quark")}38`;
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.strokeStyle = colour("quark");
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let s = 0; s <= length; s += 2) {
      const off = 5 * Math.sin(s / 5 - t / 180) * Math.min(1, s / 12, (length - s) / 12);
      ctx.lineTo(x1 + cx * s - cy * off, y1 + cy * s + cx * off);
    }
    ctx.stroke();
    ctx.lineCap = "butt";
  }

  function inside(X, Y, k, t) {
    const [show, strings] = [smooth((6 - half / FM) / 3.5), scene.broken ? 1 : smooth((1.6 - half / FM) / 0.4)];
    if (!show) return;
    const { quarks, distance, broken } = scene;
    const tie = (x1, y1, x2, y2) => {
      ctx.globalAlpha = strings;
      if (strings) string(X(x1), Y(y1), X(x2), Y(y2), t);
      ctx.globalAlpha = show;
    };
    ctx.globalAlpha = show;
    const across = (SIDE * Math.sqrt(3)) / 2;
    if (!broken) {
      const x = distance - SIDE / 2;
      tie(-SIDE / 2, across, 0, 0);
      tie(-SIDE / 2, -across, 0, 0);
      tie(x, 0, 0, 0);
      quark(X(-SIDE / 2), Y(across), quarks[0]);
      quark(X(-SIDE / 2), Y(-across), quarks[1]);
      quark(X(x), Y(0), quarks[2]);
      place = half / FM <= PULL_VIEW ? [X(x), Y(0)] : null;
      if (place && distance < REST + 0.02) text("pull →", X(x) + 18, Y(0) - 16, "accent", "600 13px", "left");
      ctx.globalAlpha = 1;
      return;
    }
    // The new pair appears where the string breaks, then both parts fly apart.
    place = null;
    const age = still.matches ? 1e9 : t - brokeAt;
    const [grow, fly] = [smooth(age / 500), smooth((age - 500) / 1100)];
    const end = BREAKS - SIDE / 2;
    const gap = end * 0.55;
    const left = -0.95 * fly;
    const right = (1.65 - end) * fly;
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = fly;
    const paint = colour(broken.baryon === "neutron" ? "neutrino" : "charged-hadron");
    disc(X(left), Y(0), NUCLEON * k, `${paint}14`, paint);
    disc(X(1.35), Y(0), PION * k, `${colour("accent")}14`, colour("accent"));
    text(broken.baryon, X(left), Y(0) - NUCLEON * k - 8, "text", "600 14px");
    text(broken.meson, X(1.35), Y(0) - PION * k - 8, "text", "600 16px");
    ctx.globalAlpha = 1;
    const fresh = gap - 0.13 * grow + (SIDE - gap + 0.13) * fly;
    const partner = gap + 0.13 * grow + (end - 0.6 - gap - 0.13) * fly;
    tie(left - SIDE / 2, across, left, 0);
    tie(left - SIDE / 2, -across, left, 0);
    tie(left + fresh, 0, left, 0);
    tie(right + partner, 0, right + end, 0);
    quark(X(left - SIDE / 2), Y(across), quarks[0]);
    quark(X(left - SIDE / 2), Y(-across), quarks[1]);
    quark(X(right + end), Y(0), quarks[2]);
    ctx.globalAlpha = grow;
    quark(X(left + fresh), Y(0), broken.born);
    quark(X(right + partner), Y(0), broken.born, true);
    ctx.globalAlpha = 1;
  }

  function draw(t) {
    if (flight) {
      const part = still.matches ? 1 : smooth((t - flight.born) / flight.lasts);
      half = flight.from * (flight.to / flight.from) ** part;
      if (part === 1) flight = null;
      onZoom(half);
    }
    const { clientWidth: w, clientHeight: h } = canvas;
    const ratio = Math.min(devicePixelRatio || 1, 3);
    const [width, height] = [Math.round(w * ratio), Math.round(h * ratio)];
    if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const scale = h / 2 / half; // pixels in a metre
    const k = scale * FM; // pixels in a fm
    // Far out the nucleus is in the middle; closer in, the chosen nucleon.
    const aside = [0, 1].map((i) => (smooth((half / FM - 2) / 3) * scene.nucleons.reduce((s, n) => s + n.at[i], 0)) / scene.nucleons.length);
    const [X, Y] = [(x) => w / 2 + (x - aside[0]) * k, (y) => h / 2 - (y - aside[1]) * k];

    ctx.fillStyle = colour("electron");
    ctx.globalAlpha = 0.55;
    for (const [x, y] of scene.dots) {
      const [px, py] = [w / 2 + x * scale, h / 2 - y * scale];
      if (px > -2 && px < w + 2 && py > -2 && py < h + 2) ctx.fillRect(px - 0.9, py - 0.9, 1.8, 1.8);
    }
    ctx.globalAlpha = 1;

    const size = Math.max(...scene.nucleons.map((n) => Math.hypot(n.at[0], n.at[1]))) + NUCLEON;
    if (size * k < 4) {
      disc(w / 2, h / 2, 4, colour("charged-hadron"));
      const times = 4 / (size * k);
      text(`nucleus, drawn ${times > 1.5 ? `${Number(times.toPrecision(2)).toLocaleString("en-US")} times ` : ""}too big`, w / 2, h / 2 + 22);
    } else if (!scene.broken) {
      const clear = smooth((6 - half / FM) / 3.5);
      for (const [i, n] of scene.nucleons.entries()) {
        const main = i === scene.nucleons.length - 1;
        const paint = colour(n.kind === "p" ? "charged-hadron" : "neutrino");
        ctx.lineWidth = 1.5;
        ctx.globalAlpha = main ? 1 : 1 - 0.75 * clear;
        const stretch = main ? 1 - smooth((scene.distance - REST) / 0.25) * 0.7 : 1;
        if (main) ctx.globalAlpha = stretch;
        disc(X(n.at[0]), Y(n.at[1]), NUCLEON * k, colour("panel"));
        disc(X(n.at[0]), Y(n.at[1]), NUCLEON * k, paint + (main && clear > 0.5 ? "14" : "55"), paint);
        if (NUCLEON * k > 9 && clear < 0.4) text(n.kind, X(n.at[0]), Y(n.at[1]) + 4, "text", "600 13px");
        ctx.globalAlpha = 1;
      }
    }
    inside(X, Y, k, t);
    const moving = flight || (!still.matches && half / FM < 1.6) || (scene.broken && !still.matches && t - brokeAt < 1700);
    if (moving) frame = requestAnimationFrame(draw);
  }
  const redraw = () => {
    cancelAnimationFrame(frame);
    if (scene) frame = requestAnimationFrame(draw);
  };
  new ResizeObserver(redraw).observe(canvas);

  const point = (e) => {
    const box = canvas.getBoundingClientRect();
    return [e.clientX - box.left, e.clientY - box.top];
  };
  const near = (e) => {
    const [x, y] = point(e);
    return place && Math.hypot(x - place[0], y - place[1]) < 34;
  };
  // Without this a finger on the quark would scroll the page.
  canvas.addEventListener("touchstart", (e) => { if (near(e.touches[0])) e.preventDefault(); }, { passive: false });
  canvas.addEventListener("pointerdown", (e) => {
    if (!near(e)) return;
    held = true;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    canvas.style.cursor = held ? "grabbing" : near(e) ? "grab" : "";
    if (!held) return;
    const fm = (point(e)[0] - canvas.clientWidth / 2) / (canvas.clientHeight / 2 / half) / FM;
    onPull(Math.min(BREAKS, Math.max(REST, fm + SIDE / 2)));
    if (scene.broken) held = false;
  });
  for (const name of ["pointerup", "pointercancel"]) canvas.addEventListener(name, () => {
    if (held) onRelease();
    held = false;
  });

  return {
    show(next) {
      if (next.broken && !scene?.broken) brokeAt = performance.now();
      scene = next;
      redraw();
    },
    zoomTo(to, lasts = 1200) {
      flight = { from: half, to, born: performance.now(), lasts };
      redraw();
    },
    zoomAt(to) {
      flight = null;
      half = to;
      redraw();
    },
    // Half height in metres that leaves room for both parts after the break.
    roomForTwo: () => Math.max(1.1, (2.15 * canvas.clientHeight) / canvas.clientWidth) * FM,
    redraw,
  };
}
