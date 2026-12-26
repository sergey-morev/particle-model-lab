// The drawings of the cloud chamber: the chamber with one track, and the map of drops against momentum.
import { CHAMBER } from "../data/chamber.js";
import { colour, prepare, say, still } from "./canvas.js";

const PAINT = { e: "electron", mu: "muon", p: "charged-hadron" };
const FLIGHT = 1400; // ms, for the flight shown after the answer

// The track of `now.track`, with the reader's circle through the middle of one half. After the answer the flight is shown.
export function createChamber(canvas) {
  let now = null;
  let frame = 0;
  let began = 0;
  function draw(t) {
    const { ctx, w, h } = prepare(canvas);
    const scale = (Math.min(w, h) / 2 - 8) / CHAMBER.radius;
    const [X, Y] = [(x) => w / 2 + x * scale, (y) => h / 2 - y * scale];
    const wall = () => { ctx.beginPath(); ctx.arc(w / 2, h / 2, CHAMBER.radius * scale, 0, 7); };
    ctx.save();
    wall();
    ctx.clip();
    ctx.fillStyle = colour("neutrino");
    ctx.fillRect(0, Y(CHAMBER.plate / 2), w, CHAMBER.plate * scale);
    const { track, half, reach, flown } = now;
    if (reach) { // the reader's circle, turned the way this half bends
      const { x, y, angle } = half.middle;
      const points = half.points;
      const [first, last] = [points[0].angle, points.at(-1).angle];
      const side = Math.sign(last - first) || 1;
      ctx.strokeStyle = colour("force");
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(X(x - side * reach * Math.sin(angle)), Y(y + side * reach * Math.cos(angle)), reach * scale, 0, 2 * Math.PI);
      ctx.globalAlpha = 0.7;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    const share = !flown || still() ? 1 : Math.min(1, (t - began) / FLIGHT);
    ctx.fillStyle = colour("text");
    const size = Math.max(0.9, scale * 0.08);
    let front = null;
    [track.before, track.after].forEach(({ points, drops }, i) => {
      const done = Math.min(1, Math.max(0, share * 2 - i));
      for (const { x, y, at } of drops) {
        if (at > done) continue;
        ctx.beginPath();
        ctx.arc(X(x), Y(y), size, 0, 7);
        ctx.fill();
      }
      if (done) front = points[Math.round(done * (points.length - 1))];
    });
    if (flown) { // an arrow where the particle is
      const [x, y, a] = [X(front.x), Y(front.y), -front.angle];
      ctx.fillStyle = colour("accent");
      ctx.beginPath();
      for (const [far, turn] of [[4, 0], [14, 2.6], [14, -2.6]]) ctx.lineTo(x + far * Math.cos(a + turn), y + far * Math.sin(a + turn));
      ctx.fill();
    }
    ctx.restore();
    ctx.strokeStyle = colour("border");
    ctx.lineWidth = 2;
    wall();
    ctx.stroke();
    ctx.textAlign = "left";
    say(ctx, "lead", 4, h / 2 + 4, "muted", "12px");
    say(ctx, "field ⊙", 4, 16, "muted", "12px");
    ctx.fillStyle = colour("muted");
    ctx.fillRect(8, h - 10, 5 * scale, 2);
    say(ctx, "5 cm", 8, h - 15, "muted", "11px");
    if (share < 1) frame = requestAnimationFrame(draw);
  }
  const redraw = () => {
    cancelAnimationFrame(frame);
    if (now) frame = requestAnimationFrame(draw);
  };
  return { show(next, fly) { now = next; if (fly) began = performance.now(); redraw(); }, redraw };
}

const [FROM, TO, LOW, HIGH] = [15, 1000, 0.8, 12];

// Drops per cm against momentum: one curve for each family, and what the reader measured on both halves.
export function createMap(canvas) {
  let now = null;
  function redraw() {
    if (!now || !canvas.clientWidth) return;
    const { ctx, w, h } = prepare(canvas);
    const [left, right, top, bottom] = [36, w - 12, 22, h - 36];
    const X = (p) => left + (Math.log(p / FROM) / Math.log(TO / FROM)) * (right - left);
    const Y = (n) => bottom - (Math.log(n / LOW) / Math.log(HIGH / LOW)) * (bottom - top);
    for (const n of [1, 2, 3, 5, 10]) {
      ctx.fillStyle = colour("border");
      ctx.fillRect(left, Math.round(Y(n)), right - left, 1);
      ctx.textAlign = "right";
      say(ctx, String(n), left - 6, Y(n) + 4, "muted", "11px");
    }
    ctx.textAlign = "left";
    say(ctx, "Drops, against a fast particle", 4, 12, "muted", "11px");
    ctx.textAlign = "center";
    for (const p of [20, 50, 100, 200, 500, 1000]) say(ctx, String(p), Math.min(X(p), right - 12), bottom + 15, "muted", "11px");
    say(ctx, "Momentum, MeV", (left + right) / 2, bottom + 30, "muted", "11px");
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, top, right - left, bottom - top);
    ctx.clip();
    for (const { id, of } of now.curves) {
      ctx.strokeStyle = colour(PAINT[id]);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let i = 0; i <= 160; i++) {
        const p = FROM * (TO / FROM) ** (i / 160);
        ctx.lineTo(X(p), Y(of(p)));
      }
      ctx.stroke();
    }
    ctx.restore();
    for (const { name, of, tag } of now.curves) say(ctx, name, X(tag), Y(of(tag)) - 10, "text", "600 12px");
    for (const { name, p, density, error } of now.points) {
      const [x, y] = [X(Math.min(TO, Math.max(FROM, p))), Y(Math.min(HIGH, density))];
      ctx.fillStyle = colour("force");
      ctx.fillRect(x - 1, Y(Math.min(HIGH, density + error)), 2, Y(density - error) - Y(Math.min(HIGH, density + error)));
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, 7);
      ctx.fill();
      ctx.textAlign = x > (left + right) / 2 ? "right" : "left";
      say(ctx, name, x + (x > (left + right) / 2 ? -9 : 9), y + (name === "above" ? -10 : 18), "text", "600 12px");
    }
  }
  return { show(next) { now = next; redraw(); }, redraw };
}
