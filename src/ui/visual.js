// The picture of the particle the student tapped, with its label and its sources.
import { PDG } from "../data/pdg.js";
import { VISUALS } from "../data/visuals.js";
import { W_EVENTS } from "../data/w.js";
import { fourLeptonMasses, histogram, parseEvents } from "../physics/peak.js";
import { makeRng } from "../physics/rng.js";
import { HYDROGEN, SLITS, bohrRadius, flavours, pairRate, proton, quarkonium, sampler, slits } from "../physics/waves.js";
import { createHistogram } from "./histogram.js";

const DOTS = 5000;
const TIME = 7000; // ms until all dots are there
const NAMES = ["e", "μ", "τ"];
const still = matchMedia("(prefers-reduced-motion: reduce)");
const make = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const colour = (name) => getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();

function prepare(canvas) {
  const { width: w, height: h } = canvas.getBoundingClientRect();
  const ratio = Math.min(devicePixelRatio || 1, 3);
  canvas.width = Math.round(w * ratio);
  canvas.height = Math.round(h * ratio);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.font = "11px system-ui, sans-serif";
  return { ctx, w, h };
}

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

export function createVisual(root, sources) {
  let current = null; // { redraw }
  let frame = 0;
  let shown = 0;

  function dots(canvas, visual, state) {
    const { size, unit, name, bar, centre, density } = cloud(visual, state);
    const pick = sampler(density, size, makeRng(7));
    const points = Array.from({ length: DOTS }, pick);
    const born = performance.now();
    const draw = (now) => {
      const { ctx, w, h } = prepare(canvas);
      const k = Math.min(w, h) / 2 / size;
      const age = still.matches ? 1 : Math.min(1, Math.max(0, now - born) / TIME);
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
    return () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(draw); };
  }

  function mixture(canvas, note, visual, antineutrino) {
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
        const key = make("span", { className: "flavour", textContent: `${NAMES[i]} ${(100 * share).toFixed(0)}%` });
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
    let moved = still.matches;
    canvas.addEventListener("pointermove", () => { moved = true; });
    const born = performance.now();
    const fly = (now) => {
      if (moved) return draw();
      const age = Math.min(1, Math.max(0, now - born) / TIME);
      at = age * visual.reach;
      draw();
      if (age < 1) frame = requestAnimationFrame(fly);
    };
    return () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(fly); };
  }

  // Smooth curves on one pair of axes. The one the student asked about is drawn in colour.
  function curves(canvas, plot, anti) {
    const { x: [from, to], log, top, ticks, xLabel, yLabel, lines, marks = [] } = plotOf(plot, anti);
    return () => {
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
  }

  async function peak(canvas, tip, note, visual, mine) {
    const chart = createHistogram(canvas, tip, () => {});
    const load = async (file) => {
      const response = await fetch(`data/${file}.csv`);
      if (!response.ok) throw new Error(String(response.status));
      return response.text();
    };
    const sets = {
      w: async () => W_EVENTS,
      z: async () => {
        const masses = parseEvents(await load("cms-545/Zmumu"), PDG.particles.mu.mass.value).map((e) => e.mass);
        return { range: [60, 120], width: 1, bins: histogram(masses, [60, 120], 1) };
      },
      higgs: async () => {
        const files = ["2e2mu", "4e", "4mu"].flatMap((name) => [2011, 2012].map((year) => load(`cms-5200/${name}_${year}`)));
        const masses = (await Promise.all(files)).flatMap(fourLeptonMasses);
        return { range: [70, 190], width: 3, bins: histogram(masses, [70, 190], 3) };
      },
    };
    try {
      const { range, width, bins } = await sets[visual.source]();
      if (mine !== shown) return;
      chart.show({ bins, range, width, window: null, snap: 0.1, ticks: 20, label: visual.label, curve: null });
    } catch {
      note.textContent = "The event file did not load. Check the connection and tap again.";
    }
    return chart;
  }

  function show(id, name) {
    const visual = VISUALS[Math.abs(id)];
    const mine = ++shown;
    cancelAnimationFrame(frame);
    current = null;
    const stage = make("div", { className: `picture shows-${visual.kind}` });
    const note = make("p", { className: "note" });
    const own = id < 0 && ["atom", "pair"].includes(visual.kind);
    const refs = own ? [...visual.refs, "pdg-conservation"] : visual.refs;
    // The label and the sources sit on the picture itself.
    const box = make("div", { className: "visual" }, make("div", { className: "badge" }, make("b", { textContent: visual.badge }), sources(refs)), stage, note);
    const canvas = make("canvas");
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", `${name}: ${visual.text}`);
    stage.append(canvas);
    if (visual.kind === "peak") {
      const tip = make("span", { className: "tip", hidden: true });
      stage.append(tip);
      const chart = peak(canvas, tip, note, visual, mine);
      current = { redraw: async () => (await chart)?.redraw() };
    } else if (visual.kind === "curve") current = { redraw: curves(canvas, visual.plot, id < 0) };
    else if (visual.kind === "flavours") current = { redraw: mixture(canvas, note, visual, id < 0) };
    else {
      const start = (state) => {
        cancelAnimationFrame(frame);
        current = { redraw: dots(canvas, visual, state) };
        current.redraw();
      };
      if (visual.states) {
        const buttons = visual.states.map((label, i) => {
          const b = make("button", { type: "button", textContent: label });
          b.addEventListener("click", () => {
            start(i);
            buttons.forEach((other) => other.setAttribute("aria-pressed", String(other === b)));
          });
          b.setAttribute("aria-pressed", String(i === 0));
          return b;
        });
        stage.after(make("div", { className: "states" }, ...buttons));
      }
      queueMicrotask(() => mine === shown && start(0));
    }
    if (["flavours", "curve"].includes(visual.kind)) queueMicrotask(() => mine === shown && current.redraw());
    box.append(make("p", { textContent: id < 0 && visual.kind === "flavours" ? visual.text.replace(" neutrino", " antineutrino") : id < 0 && visual.plot?.proton ? visual.text.replace("a lone ", "a lone anti-") : visual.text }));
    if (own) box.append(make("p", { textContent: "For the antiparticle the picture is the same, with matter and antimatter swapped everywhere." }));
    if (visual.link) box.append(make("p", {}, make("a", { href: visual.link[0], textContent: visual.link[1] })));
    root.replaceChildren(box);
  }

  return { show, redraw: () => current?.redraw() };
}
