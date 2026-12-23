import { flavours } from "../physics/waves.js";
import { colour, prepare, still } from "./canvas.js";

const TIME = 7000; // ms for the flight along the plot
const NAMES = ["e", "μ", "τ"];

// The three flavours of a neutrino along its way. The shares under the reader's finger are written in `note`.
export function createMixture(canvas, note, visual, antineutrino) {
  let frame = 0;
  let at = 0;
  const draw = () => {
    const { ctx, w, h } = prepare(canvas);
    const [left, top, right, bottom] = [34, 8, w - 8, h - 34];
    const X = (path) => left + (path / visual.reach) * (right - left);
    const Y = (p) => bottom - p * (bottom - top);
    for (let x = left; x < right; x++) {
      const p = flavours(visual.flavour, ((x - left) / (right - left)) * visual.reach, antineutrino);
      let base = 0;
      p.forEach((share, i) => {
        ctx.fillStyle = colour(`nu-${i}`);
        ctx.fillRect(x, Y(base + share), 1.5, Y(base) - Y(base + share));
        base += share;
      });
    }
    ctx.fillStyle = colour("muted");
    ctx.textAlign = "right";
    for (const p of [0, 0.5, 1]) ctx.fillText(`${p * 100}%`, left - 4, Y(p) + 4);
    ctx.textAlign = "center";
    for (let i = 0; i <= 4; i++) ctx.fillText(String((visual.reach / 4) * i), Math.min(X((visual.reach / 4) * i), right - 12), bottom + 14);
    ctx.fillText("Distance, km, for a neutrino of 1 GeV", (left + right) / 2, bottom + 29);
    ctx.fillStyle = colour("text");
    ctx.fillRect(X(at) - 1, top, 2, bottom - top);
    const p = flavours(visual.flavour, at, antineutrino);
    note.replaceChildren(`After ${Math.round(at)} km: `, ...p.flatMap((share, i) => {
      const key = Object.assign(document.createElement("span"), { className: "flavour", textContent: `${NAMES[i]} ${(100 * share).toFixed(0)}%` });
      key.style.setProperty("--c", `var(--nu-${i})`);
      return [key, " "];
    }));
  };
  canvas.addEventListener("pointermove", (e) => {
    const box = canvas.getBoundingClientRect();
    at = Math.max(0, Math.min(1, (e.clientX - box.left - 34) / (box.width - 42))) * visual.reach;
    draw();
  });
  // Until the reader points at the plot, the neutrino flies along it by itself.
  let moved = still();
  canvas.addEventListener("pointermove", () => { moved = true; });
  const born = performance.now();
  const fly = (now) => {
    if (moved) return draw();
    const age = Math.min(1, Math.max(0, now - born) / TIME);
    at = age * visual.reach;
    draw();
    if (age < 1) frame = requestAnimationFrame(fly);
  };
  const stop = () => cancelAnimationFrame(frame);
  return { stop, redraw() { stop(); frame = requestAnimationFrame(fly); } };
}
