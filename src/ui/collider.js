// The three drawings of the collider level: the ring, the shrunken world, and what a ring can give.
import * as format from "./format.js";

const still = matchMedia("(prefers-reduced-motion: reduce)");
const colour = (name) => getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();

function prepare(canvas) {
  const { clientWidth: w, clientHeight: h } = canvas;
  const ratio = Math.min(devicePixelRatio || 1, 3);
  const [width, height] = [Math.round(w * ratio), Math.round(h * ratio)];
  if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
  const ctx = canvas.getContext("2d");
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.textAlign = "center";
  return { ctx, w, h };
}
const say = (ctx, text, x, y, name = "text", font = "12px") => {
  ctx.fillStyle = colour(name);
  ctx.font = `${font} system-ui, sans-serif`;
  ctx.fillText(text, x, y);
};

// The ring from above. `fails` says why the particle does not stay: null, "magnets" or "radiation".
// `neutrino`: null, or how many times faster than the particle a neutrino leaves the top of the ring.
export function createRing(canvas) {
  let now = null;
  let frame = 0;
  function draw(t) {
    const { ctx, w, h } = prepare(canvas);
    const [x, y, r] = [w / 2, h / 2, Math.min(w, h) / 2 - 24];
    const magnets = 20;
    ctx.lineWidth = 8;
    ctx.strokeStyle = colour("border");
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 7);
    ctx.stroke();
    ctx.strokeStyle = colour("neutrino");
    for (let i = 0; i < magnets; i++) {
      const [from, step] = [(i / magnets) * 2 * Math.PI, (2 * Math.PI) / magnets];
      ctx.beginPath();
      ctx.arc(x, y, r, from, from + step * now.fill);
      ctx.stroke();
    }
    // Where the particle is after an angle s, starting at the top.
    const at = (s) => {
      if (now.fails === "magnets") { // too stiff: a wider circle that touches the ring at the top
        const wide = r * now.stiff;
        return [x + wide * Math.sin((s * r) / wide), y - r + wide * (1 - Math.cos((s * r) / wide))];
      }
      const radius = now.fails === "radiation" ? r * Math.exp(-s / 5) : r;
      return [x + radius * Math.sin(s), y - radius * Math.cos(s)];
    };
    const end = now.fails === "magnets" ? 4 : now.fails ? 14 : Infinity;
    const s = still.matches ? Math.min(end, 5) : now.fails ? ((t / 700) % (end + 1.5)) : t / 700;
    const head = Math.min(s, end);
    ctx.lineWidth = 3;
    ctx.strokeStyle = colour(now.fails ? "force" : "accent");
    ctx.beginPath();
    for (let i = 0; i <= 60; i++) ctx.lineTo(...at(Math.max(0, head - (now.fails ? 5 : 1.5) * (1 - i / 60))));
    ctx.stroke();
    ctx.fillStyle = ctx.strokeStyle;
    ctx.beginPath();
    ctx.arc(...at(head), 5, 0, 7);
    ctx.fill();
    if (now.neutrino) {
      const gone = still.matches ? w : r * (now.fails ? s : s % (2 * Math.PI)) * now.neutrino;
      ctx.strokeStyle = ctx.fillStyle = colour("text");
      ctx.lineWidth = 1.5;
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(x, y - r);
      ctx.lineTo(Math.min(w, x + gone), y - r);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(x + gone, y - r, 4, 0, 7);
      ctx.fill();
      ctx.textAlign = "right";
      say(ctx, "neutrino", w - 6, y - r - 9);
      ctx.textAlign = "center";
    }
    say(ctx, format.length(now.size), x, y + 1, "text", "600 15px");
    say(ctx, (r > 90 && now.name) || "across", x, y + 18, "muted");
    if (!still.matches) frame = requestAnimationFrame(draw);
  }
  const redraw = () => {
    cancelAnimationFrame(frame);
    if (now) frame = requestAnimationFrame(draw);
  };
  return { show(ring) { now = ring; redraw(); }, redraw };
}

// The same thing by our ruler and by the ruler of a particle flying through it from left to right.
export function createShrink(canvas) {
  let now = null;
  function redraw() {
    if (!now) return;
    const { ctx, w, h } = prepare(canvas);
    const small = w < 260;
    const r = Math.min(w / 4 - 10, h / 2 - 48);
    const y = h / 2;
    say(ctx, small ? "Straight through it" : "Flying straight through it", w / 2, 18, "muted");
    for (const [x, flat, title, size] of [[w * 0.27, 1, "our ruler", now.size], [w * 0.75, 1 / now.gamma, "its ruler", now.across]]) {
      const half = Math.max(r * flat, 0.75);
      ctx.strokeStyle = colour(flat === 1 ? "neutrino" : "accent");
      ctx.lineWidth = 1.5;
      for (const part of half > 8 ? [1, 0.6, 0.2] : [1]) {
        ctx.beginPath();
        ctx.ellipse(x, y, half * part, r, 0, 0, 7);
        ctx.stroke();
      }
      say(ctx, format.length(size), x, y + r + 18, "text", `600 ${small ? 11 : 13}px`);
      say(ctx, title, x, y + r + 32, "muted", "11px");
    }
    ctx.strokeStyle = ctx.fillStyle = colour("force");
    ctx.beginPath();
    ctx.moveTo(4, y);
    ctx.lineTo(w * 0.27 - r - 6 > 14 ? w * 0.27 - r - 4 : 14, y);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(6, y, 3.5, 0, 7);
    ctx.fill();
    if (r / now.gamma < 0.75 && !small) say(ctx, `drawn ${format.number(0.75 / (r / now.gamma))} times too thick`, w * 0.75, y - r - 8, "muted", "11px");
  }
  return { show(next) { now = next; redraw(); }, redraw };
}

// Highest energy against diameter, both in powers of ten. `lines`: { name, of(size), main }; `points`: { name, size, energy }.
export function createLimits(canvas) {
  let now = null;
  function redraw() {
    if (!now) return;
    const { ctx, w, h } = prepare(canvas);
    const { lines, points, size: [from, to], energy: [low, high], you } = now;
    const [left, right, top, bottom] = [52, w - 12, 20, h - 36];
    const X = (x) => left + (Math.log10(x / from) / Math.log10(to / from)) * (right - left);
    const Y = (e) => bottom - (Math.log10(e / low) / Math.log10(high / low)) * (bottom - top);
    ctx.font = "11px system-ui, sans-serif";
    for (let n = Math.ceil(Math.log10(low)); n <= Math.log10(high); n += 4) {
      ctx.fillStyle = colour("border");
      ctx.fillRect(left, Math.round(Y(10 ** n)), right - left, 1);
      ctx.textAlign = "right";
      ctx.fillStyle = colour("muted");
      ctx.fillText(format.power(n), left - 6, Y(10 ** n) + 4);
    }
    ctx.textAlign = "left";
    ctx.fillText("Energy, GeV", 4, 11);
    ctx.textAlign = "center";
    const marks = w < 500 ? [[1, "1 m"], [1e5, "100 km"], [1.5e11, "1 au"], [9.46e18, "1000 ly"]] : [[1, "1 m"], [1e3, "1 km"], [1e6, "1000 km"], [1.5e11, "1 au"], [9.46e15, "1 light-year"], [9.46e19, "10,000 ly"]];
    for (const [x, text] of marks) ctx.fillText(text, X(x), bottom + 15);
    ctx.fillText("Diameter of the ring", (left + right) / 2, bottom + 30);
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, top, right - left, bottom - top);
    ctx.clip();
    for (const { of, main } of lines) {
      ctx.strokeStyle = colour(main ? "accent" : "neutrino");
      ctx.lineWidth = main ? 3 : 1.2;
      ctx.beginPath();
      for (let i = 0; i <= 200; i++) {
        const x = from * (to / from) ** (i / 200);
        ctx.lineTo(X(x), Y(of(x)));
      }
      ctx.stroke();
    }
    ctx.restore();
    lines.filter((line) => line.name).forEach(({ of, name, main }, i, all) => {
      const x = 10 ** (17.5 - 1.8 * (all.length - 1 - i));
      say(ctx, name, X(x), Y(of(x)) + (i === all.length - 1 ? -10 : 18), main ? "text" : "muted", main ? "600 13px" : "12px");
    });
    for (const { name, size, energy } of points) {
      ctx.fillStyle = colour("text");
      ctx.fillRect(X(size) - 2.5, Y(energy) - 2.5, 5, 5);
      ctx.textAlign = "right";
      say(ctx, name, X(size) - 7, Y(energy) - 3, "text", "11px");
    }
    ctx.fillStyle = colour("force");
    ctx.beginPath();
    ctx.arc(X(you.size), Math.min(bottom, Math.max(top, Y(you.energy))), 6, 0, 7);
    ctx.fill();
    ctx.textAlign = "left";
    say(ctx, "you", X(you.size) + 9, Math.min(bottom - 2, Math.max(top + 10, Y(you.energy) + 12)), "text", "600 12px");
  }
  return { show(next) { now = next; redraw(); }, redraw };
}
