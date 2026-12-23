// The inside of a proton or a neutron: quarks, and the strings of the gluon field between them.
import { BREAKS, NUCLEON, PION } from "../data/inside.js";
import { SIDE } from "../physics/inside.js";
import { colour } from "./canvas.js";

const ACROSS = (SIDE * Math.sqrt(3)) / 2;
export const smooth = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };

// Words with a rim in the colour of the page, so that they can be read over a drawing.
export function label(ctx, words, x, y, name = "text", font = "12px", align = "center") {
  ctx.font = `${font} system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.lineWidth = 3;
  ctx.strokeStyle = colour("panel");
  ctx.strokeText(words, x, y);
  ctx.fillStyle = colour(name);
  ctx.fillText(words, x, y);
}
export function disc(ctx, x, y, r, fill, line) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 7);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (line) { ctx.strokeStyle = line; ctx.stroke(); }
}

function quark(ctx, x, y, name, anti = false) {
  const paint = colour(name === "u" ? "nu-0" : "nu-1");
  ctx.lineWidth = 2.5;
  disc(ctx, x, y, 11, anti ? colour("panel") : paint, paint);
  ctx.font = "600 13px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = anti ? colour("text") : "#fff";
  ctx.fillText(name, x, y + (anti ? 6 : 4));
  if (anti) ctx.fillRect(x - 4, y - 7, 8, 1.5);
}

// A tube of the gluon field: as thick when long as when short.
function string(ctx, x1, y1, x2, y2, t) {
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

// `at` turns fm into the picture: { X, Y, k: pixels in a fm, t: ms }. A string joins two points given in fm.
const tie = (ctx, { X, Y, t }, x1, y1, x2, y2) => string(ctx, X(x1), Y(y1), X(x2), Y(y2), t);

// Three quarks; the last one is `distance` from the middle of the other two. show and strings: how clearly each is seen, 0 to 1.
export function drawWhole(ctx, at, { quarks, distance }, show, strings) {
  const { X, Y } = at;
  const x = distance - SIDE / 2;
  ctx.globalAlpha = strings;
  if (strings) for (const [a, b] of [[-SIDE / 2, ACROSS], [-SIDE / 2, -ACROSS], [x, 0]]) tie(ctx, at, a, b, 0, 0);
  ctx.globalAlpha = show;
  quark(ctx, X(-SIDE / 2), Y(ACROSS), quarks[0]);
  quark(ctx, X(-SIDE / 2), Y(-ACROSS), quarks[1]);
  quark(ctx, X(x), Y(0), quarks[2]);
  ctx.globalAlpha = 1;
}

// The new pair appears where the string breaks, then both parts fly apart. age: ms since the break; show as above.
export function drawBroken(ctx, at, { quarks, broken }, show, age) {
  const { X, Y, k } = at;
  const [grow, fly] = [smooth(age / 500), smooth((age - 500) / 1100)];
  const end = BREAKS - SIDE / 2;
  const gap = end * 0.55;
  const left = -0.95 * fly;
  const right = (1.65 - end) * fly;
  ctx.lineWidth = 1.5;
  ctx.globalAlpha = fly;
  const paint = colour(broken.baryon === "neutron" ? "neutrino" : "charged-hadron");
  disc(ctx, X(left), Y(0), NUCLEON * k, `${paint}14`, paint);
  disc(ctx, X(1.35), Y(0), PION * k, `${colour("accent")}14`, colour("accent"));
  label(ctx, broken.baryon, X(left), Y(0) - NUCLEON * k - 8, "text", "600 14px");
  label(ctx, broken.meson, X(1.35), Y(0) - PION * k - 8, "text", "600 16px");
  const fresh = gap - 0.13 * grow + (SIDE - gap + 0.13) * fly;
  const partner = gap + 0.13 * grow + (end - 0.6 - gap - 0.13) * fly;
  ctx.globalAlpha = 1;
  tie(ctx, at, left - SIDE / 2, ACROSS, left, 0);
  tie(ctx, at, left - SIDE / 2, -ACROSS, left, 0);
  tie(ctx, at, left + fresh, 0, left, 0);
  tie(ctx, at, right + partner, 0, right + end, 0);
  ctx.globalAlpha = show;
  quark(ctx, X(left - SIDE / 2), Y(ACROSS), quarks[0]);
  quark(ctx, X(left - SIDE / 2), Y(-ACROSS), quarks[1]);
  quark(ctx, X(right + end), Y(0), quarks[2]);
  ctx.globalAlpha = grow;
  quark(ctx, X(left + fresh), Y(0), broken.born);
  quark(ctx, X(right + partner), Y(0), broken.born, true);
  ctx.globalAlpha = 1;
}
