// The drawings of Build a hadron: the bag with its quarks, and three bars of mass.
import { colour, prepare, say } from "./canvas.js";
import * as format from "./format.js";

// Three colours that cancel; an antiquark is a ring in the colour it takes away.
const COLOURS = ["#d9483b", "#2a9152", "#3f78d8"];
const isQuark = (q) => q === q.toLowerCase();
export const letter = (q) => (isQuark(q) ? q : `${q.toLowerCase()}\u0304`);

// Quarks take the three colours in turn, antiquarks cancel them from the end.
function paint(quarks) {
  const matter = quarks.filter(isQuark).length;
  let [n, anti] = [0, 0];
  return quarks.map((q) => (isQuark(q) ? n++ % 3 : (((matter - 1 - anti++) % 3) + 3) % 3));
}

export function createBag(canvas) {
  let now = null;
  function redraw() {
    if (!now || !canvas.clientWidth) return;
    const { ctx, w, h } = prepare(canvas);
    const { quarks, spins, open } = now;
    const [cx, cy] = [w / 2, h / 2];
    const big = Math.min(w, h) / 2 - 12;
    const paints = paint(quarks);
    const far = quarks.length > 1 ? big * 0.56 : 0;
    const at = quarks.map((_, i) => {
      const turn = (quarks.length === 2 ? Math.PI : -Math.PI / 2) + (2 * Math.PI * i) / quarks.length;
      return [cx + far * Math.cos(turn), cy + far * Math.sin(turn)];
    });
    ctx.lineWidth = 2;
    ctx.strokeStyle = colour(open ? "force" : quarks.length ? "accent" : "border");
    ctx.setLineDash(open || !quarks.length ? [6, 6] : []);
    ctx.beginPath();
    ctx.arc(cx, cy, big, 0, 7);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = colour("neutrino");
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (const [x, y] of at) { ctx.moveTo(cx, cy); ctx.lineTo(x, y); }
    if (open) { ctx.moveTo(cx, cy); ctx.lineTo(w, cy); } // a string that finds no end inside
    ctx.stroke();
    const size = big * 0.24;
    quarks.forEach((q, i) => {
      const [x, y] = at[i];
      ctx.beginPath();
      ctx.arc(x, y, size, 0, 7);
      ctx.fillStyle = isQuark(q) ? COLOURS[paints[i]] : colour("panel");
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = COLOURS[paints[i]];
      ctx.stroke();
      ctx.fillStyle = isQuark(q) ? "#fff" : colour("text");
      ctx.font = `600 ${Math.round(size)}px system-ui, sans-serif`;
      ctx.fillText(letter(q), x, y + size * 0.32);
      if (spins) {
        const up = spins[i];
        const [ax, top, low] = [x + size * (x < cx - 1 ? -1.45 : 1.45), y - size * 0.8, y + size * 0.8];
        const [tip, end, back] = up ? [top, low, 7] : [low, top, -7];
        ctx.strokeStyle = colour("text");
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(ax, end);
        ctx.lineTo(ax, tip);
        ctx.moveTo(ax - 5, tip + back);
        ctx.lineTo(ax, tip);
        ctx.lineTo(ax + 5, tip + back);
        ctx.stroke();
      }
    });
    if (!quarks.length) say(ctx, "Add a quark", cx, cy + 5, "muted", "14px");
  }
  return { show(next) { now = next; redraw(); }, redraw };
}

// Bars of mass, one for each { name, mass in MeV, paint }.
export function createBars(canvas) {
  let bars = null;
  function redraw() {
    if (!bars || !canvas.clientWidth) return;
    const { ctx, w } = prepare(canvas);
    const most = Math.max(1, ...bars.map((b) => b.mass ?? 0));
    ctx.textAlign = "left";
    bars.forEach(({ name, mass, paint: as, text }, i) => {
      const y = 14 + i * 54;
      say(ctx, name, 0, y, "text", "12px");
      const long = ((w - 100) * (mass ?? 0)) / most;
      ctx.fillStyle = colour(as);
      ctx.fillRect(0, y + 8, mass ? Math.max(2, long) : 0, 20);
      say(ctx, mass ? format.energy(mass / 1000) : text, mass ? Math.max(2, long) + 8 : 0, y + 23, mass ? "text" : "muted", mass ? "600 12px" : "12px");
    });
  }
  return { show(next) { bars = next; redraw(); }, redraw };
}
