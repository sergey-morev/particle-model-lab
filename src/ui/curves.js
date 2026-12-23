import { PDG } from "../data/pdg.js";
import { pairRate, proton } from "../physics/waves.js";
import { colour, prepare } from "./canvas.js";

// What each smooth plot shows: axes, curves with names, upright marks.
function plotOf(plot, anti) {
  const decimals = (n) => ({ text: (y) => y.toFixed(n) });
  if (plot.proton) {
    const mine = anti ? { u: "ū", d: "d̄", s: "s̄" }[plot.proton] : plot.proton;
    const names = anti ? ["ū", "d̄", "s̄"] : ["u", "d", "s", "g"];
    const at = { u: 0.2, d: 0.13, s: 0.002, g: 0.012, "ū": 0.003, "d̄": 0.0006, "s̄": 0.002 };
    return {
      x: [1e-4, 1], log: true, top: anti ? 0.8 : 3.2, xLabel: "Share x of the proton's momentum", yLabel: { ...decimals(1), name: "x × number per unit of x" },
      ticks: [[1e-4, "0.0001"], [1e-3, "0.001"], [1e-2, "0.01"], [0.1, "0.1"], [1, "1"]],
      lines: names.map((name) => ({ name, at: at[name], main: name === mine, of: (x) => proton(Math.min(x, 1 - 1e-9))[name] })).sort((a, b) => a.main - b.main),
    };
  }
  if (plot.alive) {
    const life = PDG.particles[plot.alive].lifeFromWidth * 1e24;
    return {
      x: [0, 4], top: 1, xLabel: "Time, 10⁻²⁴ s", yLabel: { text: (y) => `${y * 100}%`, name: "Still there" }, ticks: [0, 1, 2, 3, 4].map((x) => [x, String(x)]),
      marks: [[3.3, "hadrons form"]], lines: [{ main: true, of: (t) => Math.exp(-t / life) }],
    };
  }
  const mass = PDG.particles[plot.threshold].mass.value;
  return {
    x: [3.4, 4.4], top: 4, xLabel: "Energy of the collision, GeV", yLabel: { ...decimals(0), name: "Rate, nanobarn" }, ticks: [3.4, 3.6, 3.8, 4, 4.2, 4.4].map((x) => [x, x.toFixed(1)]),
    marks: [[2 * mass, "twice the τ mass"]], lines: [{ main: true, of: (E) => pairRate(E, mass) }],
  };
}

// Smooth curves on one pair of axes. The one the student asked about is drawn in colour.
export function createCurves(canvas, plot, anti) {
  const { x: [from, to], log, top, ticks, xLabel, yLabel, lines, marks = [] } = plotOf(plot, anti);
  const redraw = () => {
    const { ctx, w, h } = prepare(canvas);
    const [left, high, right, low] = [40, 22, w - 10, h - 34];
    const place = (x) => (log ? Math.log(x / from) / Math.log(to / from) : (x - from) / (to - from));
    const back = (t) => (log ? from * (to / from) ** t : from + t * (to - from));
    const X = (x) => left + place(x) * (right - left);
    const Y = (y) => low - (y / top) * (low - high);
    ctx.textAlign = "right";
    for (let i = 0; i <= 4; i++) {
      ctx.fillStyle = colour("border");
      ctx.fillRect(left, Math.round(Y((top / 4) * i)), right - left, 1);
      ctx.fillStyle = colour("muted");
      ctx.fillText(yLabel.text((top / 4) * i), left - 5, Y((top / 4) * i) + 4);
    }
    ctx.textAlign = "left";
    ctx.fillText(yLabel.name, 4, 11);
    ctx.textAlign = "center";
    for (const [x, text] of ticks) ctx.fillText(text, Math.min(X(x), right - 8), low + 14);
    ctx.fillText(xLabel, (left + right) / 2, low + 29);
    for (const [x, text] of marks) {
      ctx.fillStyle = colour("text");
      ctx.fillRect(X(x) - 0.5, high, 1, low - high);
      const late = place(x) > 0.5;
      ctx.textAlign = late ? "right" : "left";
      ctx.fillText(text, X(x) + (late ? -5 : 5), high + 12);
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, high, right - left, low - high + 1);
    ctx.clip();
    for (const { of, main } of lines) {
      ctx.beginPath();
      for (let i = 0; i <= 400; i++) {
        const x = back(i / 400);
        ctx.lineTo(X(x), Y(of(x)));
      }
      ctx.strokeStyle = colour(main ? "accent" : "neutrino");
      ctx.lineWidth = main ? 3 : 1.2;
      ctx.stroke();
    }
    ctx.restore();
    for (const { of, main, name, at } of lines) {
      if (!name) continue;
      ctx.fillStyle = colour(main ? "text" : "muted");
      ctx.font = `${main ? "600 15px" : "13px"} system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText(name, X(at), Y(of(at)) + (name === "s" ? 17 : -7));
    }
  };
  return { redraw };
}
