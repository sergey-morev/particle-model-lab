// One picture from the atom down to the quarks. The place in the middle is always the chosen proton or neutron.
import { BREAKS, NUCLEON } from "../data/inside.js";
import { REST, SIDE } from "../physics/inside.js";
import { colour, prepare, still } from "./canvas.js";
import { disc, drawBroken, drawWhole, label, smooth } from "./strings.js";

const FM = 1e-15;
const SPECK = 4; // pixels: a nucleus smaller than this is drawn as a dot of this size
const PULL_VIEW = 1.2; // half height in fm below which the strings are clear and the quark can be taken

function drawElectrons(ctx, dots, w, h, scale) {
  ctx.fillStyle = colour("electron");
  ctx.globalAlpha = 0.55;
  for (const [x, y] of dots) {
    const [px, py] = [w / 2 + x * scale, h / 2 - y * scale];
    if (px > -2 && px < w + 2 && py > -2 && py < h + 2) ctx.fillRect(px - 0.9, py - 0.9, 1.8, 1.8);
  }
  ctx.globalAlpha = 1;
}

// From far away the nucleus is a dot, drawn `times` too big.
function drawSpeck(ctx, w, h, times) {
  disc(ctx, w / 2, h / 2, SPECK, colour("charged-hadron"));
  label(ctx, `nucleus, drawn ${times > 1.5 ? `${Number(times.toPrecision(2)).toLocaleString("en-US")} times ` : ""}too big`, w / 2, h / 2 + 22);
}

// Closer in (half: half height in fm) the others fade, and the chosen one, the last, opens up.
function drawNucleons(ctx, { X, Y, k }, { nucleons, distance }, half) {
  const clear = smooth((6 - half) / 3.5);
  for (const n of nucleons) {
    const main = n === nucleons.at(-1);
    const paint = colour(n.kind === "p" ? "charged-hadron" : "neutrino");
    const [x, y, r] = [X(n.at[0]), Y(n.at[1]), NUCLEON * k];
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = main ? 1 - smooth((distance - REST) / 0.25) * 0.7 : 1 - 0.75 * clear;
    disc(ctx, x, y, r, colour("panel"));
    disc(ctx, x, y, r, paint + (main && clear > 0.5 ? "14" : "55"), paint);
    if (r > 9 && clear < 0.4) label(ctx, n.kind, x, y + 4, "text", "600 13px");
    ctx.globalAlpha = 1;
  }
}

// onPull(distance) while the reader drags the quark; onRelease() when it is let go; onZoom(half height in metres).
export function createZoom(canvas, { onPull, onRelease, onZoom }) {
  let scene = null; // { dots, nucleons, quarks: [stay, stay, pulled], distance, broken }
  let half = 1e-10; // half of the height of the picture, m
  let flight = null;
  let frame = 0;
  let brokeAt = 0;
  let held = false;
  let place = null;

  function draw(t) {
    if (flight) {
      const part = still() ? 1 : smooth((t - flight.born) / flight.lasts);
      half = flight.from * (flight.to / flight.from) ** part;
      if (part === 1) flight = null;
      onZoom(half);
    }
    const { ctx, w, h } = prepare(canvas);
    const scale = h / 2 / half; // pixels in a metre
    const k = scale * FM; // pixels in a fm
    // Far out the nucleus is in the middle; closer in, the chosen nucleon.
    const aside = [0, 1].map((i) => (smooth((half / FM - 2) / 3) * scene.nucleons.reduce((s, n) => s + n.at[i], 0)) / scene.nucleons.length);
    const at = { X: (x) => w / 2 + (x - aside[0]) * k, Y: (y) => h / 2 - (y - aside[1]) * k, k, t };

    drawElectrons(ctx, scene.dots, w, h, scale);
    const size = Math.max(...scene.nucleons.map((n) => Math.hypot(n.at[0], n.at[1]))) + NUCLEON;
    if (size * k < SPECK) drawSpeck(ctx, w, h, SPECK / (size * k));
    else if (!scene.broken) drawNucleons(ctx, at, scene, half / FM);

    place = null;
    const show = smooth((6 - half / FM) / 3.5);
    if (show && scene.broken) drawBroken(ctx, at, scene, show, still() ? 1e9 : t - brokeAt);
    else if (show) {
      drawWhole(ctx, at, scene, show, smooth((1.6 - half / FM) / 0.4));
      if (half / FM <= PULL_VIEW) place = [at.X(scene.distance - SIDE / 2), at.Y(0)];
      if (place && scene.distance < REST + 0.02) label(ctx, "pull →", place[0] + 18, place[1] - 16, "accent", "600 13px", "left");
    }
    const moving = flight || (!still() && half / FM < 1.6) || (scene.broken && !still() && t - brokeAt < 1700);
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
    // Whether a nucleus of this radius in fm is too small to be drawn as it is.
    tooSmall: (size) => (size * FM * canvas.clientHeight) / 2 / half < SPECK,
    // Half height in metres that leaves room for both parts after the break.
    roomForTwo: () => Math.max(1.1, (2.15 * canvas.clientHeight) / canvas.clientWidth) * FM,
    redraw,
  };
}
