// The drawings of the beam level: the two beams, one collision seen along the beam, and the Z curve.
import * as format from "./format.js";

const still = matchMedia("(prefers-reduced-motion: reduce)");
const colour = (name) => getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();
const PAINT = { hadron: "charged-hadron", b: "quark", electron: "electron", muon: "muon" };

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
const dot = (ctx, x, y, r) => {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 7);
  ctx.fill();
};

// Two beams on one ring, in opposite directions. In the middle, what they carry, meeting at the same moment as the beams.
export function createBeams(canvas) {
  let now = null;
  let frame = 0;
  // A nucleus or a proton is a flat disc, seen from its edge; an electron is a point. Sizes follow the cube root of the nucleons.
  function carried(ctx, beam, x, y, unit, paint) {
    ctx.fillStyle = ctx.strokeStyle = colour(paint);
    if (!beam.nucleons) return dot(ctx, x, y, 3);
    const r = unit * Math.cbrt(beam.nucleons);
    ctx.beginPath();
    ctx.ellipse(x, y, Math.max(2.5, r * 0.16), r, 0, 0, 7);
    ctx.fill();
  }
  function draw(t) {
    const { ctx, w, h } = prepare(canvas);
    const [x, y, r] = [w / 2, h / 2, Math.min(w, h) / 2 - 22];
    const s = still.matches ? 0.55 : (t / 1600) % 1; // from one meeting to the next: half a turn
    ctx.lineWidth = 8;
    ctx.strokeStyle = colour("border");
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 7);
    ctx.stroke();
    const half = still.matches ? 0 : Math.floor(t / 1600) % 2;
    now.beams.forEach((beam, i) => {
      const [way, paint] = [i ? -1 : 1, i ? "force" : "electron"];
      const angle = Math.PI * (half + s) * way - Math.PI / 2;
      ctx.strokeStyle = ctx.fillStyle = colour(paint);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, r, angle - 0.6 * way, angle, way < 0);
      ctx.stroke();
      dot(ctx, x + r * Math.cos(angle), y + r * Math.sin(angle), 5);
      const reach = r - 26;
      const from = x + (i ? 1 : -1) * reach * (1 - s);
      carried(ctx, beam, from, y, r / 20, paint);
      say(ctx, beam.short, x + (i ? 1 : -1) * r * 0.5, y + r * 0.58, paint, "600 15px");
      if (beam.anti) ctx.fillRect(x + (i ? 1 : -1) * r * 0.5 - 4, y + r * 0.58 - 11, 8, 1.5);
    });
    if (s > 0.94 || (s < 0.06 && !still.matches)) {
      ctx.fillStyle = colour("higgs");
      dot(ctx, x, y, 9);
    }
    say(ctx, now.ring, x, y - r * 0.62, "text", "600 14px");
    say(ctx, `${format.length(now.around)} around`, x, y - r * 0.62 + 16, "muted", "11px");
    if (!still.matches) frame = requestAnimationFrame(draw);
  }
  const redraw = () => {
    cancelAnimationFrame(frame);
    if (now) frame = requestAnimationFrame(draw);
  };
  return { show(pair) { now = pair; redraw(); }, redraw };
}

// One collision seen along the beam. Tracks bend in the magnet of the detector, slow ones more.
export function createEvent(canvas) {
  let now = null;
  let frame = 0;
  let began = 0;
  function draw(t) {
    const { ctx, w, h } = prepare(canvas);
    const [x, y, r] = [w / 2, h / 2 - 6, Math.min(w, h) / 2 - 24];
    const grown = still.matches ? 1 : Math.min(1, Math.max(0, (t - began) / 500));
    ctx.strokeStyle = colour("border");
    ctx.lineWidth = 1.5;
    for (const part of [0.35, 0.7, 1]) {
      ctx.beginPath();
      ctx.arc(x, y, r * part, 0, 7);
      ctx.stroke();
    }
    const many = now.tracks.length > 100;
    ctx.globalAlpha = many ? 0.35 : 1;
    for (const { angle, pt, charge, type } of now.tracks) {
      const lepton = type === "electron" || type === "muon";
      ctx.strokeStyle = colour(PAINT[type]);
      ctx.lineWidth = lepton ? 3 : many ? 0.6 : 1.6;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let i = 1; i <= 12; i++) {
        const far = (i / 12) * grown;
        const turned = angle + charge * Math.min(1.2, 0.35 / pt) * far;
        ctx.lineTo(x + r * far * Math.cos(turned), y + r * far * Math.sin(turned));
      }
      ctx.stroke();
      if (lepton && grown === 1) say(ctx, type, x + r * 0.62 * Math.cos(angle) + 32 * Math.abs(Math.sin(angle)), y + r * 0.62 * Math.sin(angle) - 9 * Math.abs(Math.cos(angle)), "text", "600 12px");
    }
    ctx.globalAlpha = 1;
    if (now.kind === "PbPb") {
      ctx.fillStyle = colour("higgs");
      dot(ctx, x, y, r * 0.13);
    }
    say(ctx, now.caption, w / 2, h - 8, "muted", "12px");
    if (grown < 1) frame = requestAnimationFrame(draw);
  }
  const redraw = () => {
    cancelAnimationFrame(frame);
    if (now) frame = requestAnimationFrame(draw);
  };
  return { show(event, fresh) { now = event; if (fresh) began = performance.now(); redraw(); }, redraw };
}

// A few curves on plain axes. `lines`: { of(x), name, main }; `names`: what the axes show; `you`: a mark on the main curve, or null.
export function createCurve(canvas) {
  let now = null;
  function redraw() {
    if (!now || !canvas.clientWidth) return;
    const { ctx, w, h } = prepare(canvas);
    const { lines, names, from, to, step, high, rise, you, rate } = now;
    const [left, right, top, bottom] = [36, w - 12, 20, h - 36];
    const X = (e) => left + ((e - from) / (to - from)) * (right - left);
    const Y = (n) => bottom - (n / high) * (bottom - top);
    for (let n = 0; n <= high; n += rise) {
      ctx.fillStyle = colour("border");
      ctx.fillRect(left, Math.round(Y(n)), right - left, 1);
      ctx.textAlign = "right";
      say(ctx, String(n), left - 6, Y(n) + 4, "muted", "11px");
    }
    ctx.textAlign = "left";
    say(ctx, names[1], 4, 11, "muted", "11px");
    ctx.textAlign = "center";
    for (let e = from; e <= to; e += step) say(ctx, format.number(e), Math.min(X(e), right - 12), bottom + 15, "muted", "11px");
    say(ctx, names[0], (left + right) / 2, bottom + 30, "muted", "11px");
    for (const { of, name, main, tag } of lines) {
      ctx.strokeStyle = colour(main ? "accent" : "neutrino");
      ctx.lineWidth = main ? 3 : 1.2;
      ctx.beginPath();
      let peak = [from, -1];
      for (let i = 0; i <= 280; i++) {
        const e = from + ((to - from) * i) / 280;
        if (of(e) > peak[1]) peak = [e, of(e)];
        ctx.lineTo(X(e), Y(of(e)));
      }
      ctx.stroke();
      const [tagX, tagY] = tag ? [X(tag), Y(of(tag)) - 10] : [X(peak[0]) + 24, Y(peak[1])];
      ctx.textAlign = "left";
      if (!name) continue;
      ctx.strokeRect(tagX, tagY, 14, 0);
      ctx.lineWidth = 1;
      say(ctx, name, tagX + 18, tagY + 4, main ? "text" : "muted", main ? "600 12px" : "12px");
    }
    if (you === null) return;
    if (you < from || you > to) {
      ctx.textAlign = you < from ? "left" : "right";
      say(ctx, you < from ? "← you are further down" : "you are further up →", you < from ? left + 6 : right - 4, bottom - 12, "text", "600 12px");
      return;
    }
    ctx.fillStyle = colour("force");
    dot(ctx, X(you), Y(rate), 6);
    ctx.textAlign = "center";
    say(ctx, "you", X(you), Y(rate) + 22, "text", "600 12px");
  }
  return { show(next) { now = next; redraw(); }, redraw };
}
