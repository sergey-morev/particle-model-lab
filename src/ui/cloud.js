// Pictures made of dots: each dot is one place where the particle was found.
import { PDG } from "../data/pdg.js";
import { makeRng } from "../physics/rng.js";
import { HYDROGEN, SLITS, bohrRadius, quarkonium, sampler, slits } from "../physics/waves.js";
import { colour, prepare, still } from "./canvas.js";

const DOTS = 5000;
const TIME = 7000; // ms until all dots are there

// Where dots fall, for a picture of half height `size` in `unit`s.
function cloud(visual, state) {
  if (visual.kind === "slits") return { size: 0.03, unit: 0.001, name: "mm", bar: 10, density: (x) => slits(x, SLITS) };
  if (visual.kind === "pair") {
    const { density } = quarkonium(visual.mass, state);
    const size = (state ? 1.1 : 0.7) * (visual.mass > 3 ? 0.55 : 1);
    return { size, unit: 1, name: "fm", bar: size > 0.5 ? 0.5 : 0.1, centre: true, density: (x, y) => density(Math.hypot(x, y)) };
  }
  const { size, density } = HYDROGEN[visual.states[state]];
  const radius = bohrRadius(PDG.particles[visual.key].mass.value);
  const bar = [500, 200, 100, 50, 1, 0.5, 0.2].find((b) => b < size * radius * 0.7);
  return { size, unit: 1 / radius, name: "pm", bar, centre: true, density: (x, y) => { const r = Math.hypot(x, y); return density(r, r ? y / r : 0); } };
}

export function createCloud(canvas, visual, state) {
  let frame = 0;
  const { size, unit, name, bar, centre, density } = cloud(visual, state);
  const pick = sampler(density, size, makeRng(7));
  const points = Array.from({ length: DOTS }, pick);
  const born = performance.now();
  const draw = (now) => {
    const { ctx, w, h } = prepare(canvas);
    ctx.textAlign = "left";
    const k = Math.min(w, h) / 2 / size;
    const age = still() ? 1 : Math.min(1, Math.max(0, now - born) / TIME);
    // Slow at first, so that single dots can be seen landing.
    const count = Math.ceil(DOTS * age ** 2.5);
    ctx.fillStyle = colour("accent");
    ctx.globalAlpha = 0.6;
    for (const [x, y] of points.slice(0, count)) ctx.fillRect(w / 2 + x * k - 0.7, h / 2 - y * k - 0.7, 1.4, 1.4);
    ctx.globalAlpha = 1;
    if (centre) {
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 3, 0, 7);
      ctx.fillStyle = colour("text");
      ctx.fill();
    }
    const length = bar * unit * k;
    ctx.fillStyle = colour("muted");
    ctx.fillRect(8, h - 20, length, 2);
    ctx.fillText(`${bar} ${name}`, 8, h - 6);
    if (age < 1) frame = requestAnimationFrame(draw);
  };
  const stop = () => cancelAnimationFrame(frame);
  return { stop, redraw() { stop(); frame = requestAnimationFrame(draw); } };
}
