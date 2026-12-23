import { PDG } from "./data/pdg.js";
import { makeRng } from "./physics/rng.js";
import { histogram, measure, parseEvents, select } from "./physics/peak.js";
import * as format from "./ui/format.js";
import { createHistogram } from "./ui/histogram.js";
import { themeSwitch } from "./ui/theme.js";
import { createView } from "./ui/view.js";

const $ = (id) => document.getElementById(id);
const RANGE = [2, 5]; // GeV, the range CMS chose for this file
const CHAMBER = 4.8; // m; a muon found in the tracker is drawn to the first chamber only
const CANDIDATES = [["phi", "φ"], ["J/psi", "J/ψ"], ["psi(2S)", "ψ(2S)"], ["Upsilon(1S)", "Υ(1S)"], ["Z", "Z"]];

const view = createView($("detector"));
const chart = createHistogram($("chart"), $("tip"), (w) => {
  $("from").value = w[0].toFixed(2);
  $("to").value = w[1].toFixed(2);
  update();
});
let events = [];
let taken = 0;
let result = null;

function showEvent(event) {
  const tracks = event.muons.map((m, i) => ({ id: m.charge < 0 ? 13 : -13, p: m.p, at: [0, 0, 0], stop: event.global || i === 0 ? 7.4 : CHAMBER }));
  view.show({ id: null, tracks }, 0, makeRng(1));
  const [a, b] = event.muons;
  const number = (x) => x.toFixed(2);
  const total = [0, 1, 2, 3].map((i) => a.p[i] + b.p[i]);
  $("sum").textContent = `Energies: ${number(a.p[0])} + ${number(b.p[0])} = ${number(total[0])} GeV. Momenta added as arrows: ${number(Math.hypot(...total.slice(1)))} GeV. `
    + `Mass of the pair: √(${number(total[0])}² − ${number(Math.hypot(...total.slice(1)))}²) = ${number(event.mass)} GeV.`;
}

function take(n) {
  if (taken >= events.length) return;
  taken = Math.min(events.length, taken + n);
  showEvent(events[taken - 1]);
  update();
}

const cuts = () => ({ charges: document.querySelector("[name=charges]:checked").value, global: $("global").checked, pt: Number($("pt").value) });

function windowNow() {
  const [a, b] = [$("from"), $("to")].map((x) => (x.value === "" ? NaN : Number(x.value)));
  return b - a >= 0.02 && a >= RANGE[0] && b <= RANGE[1] ? [a, b] : null;
}

function update() {
  const masses = select(events.slice(0, taken), cuts()).map((e) => e.mass);
  const width = Number($("width").value);
  const window = windowNow();
  chart.show({ bins: histogram(masses, RANGE, width), range: RANGE, width, window });
  $("ptText").textContent = `${Number($("pt").value).toFixed(1)} GeV`;
  $("count").textContent = `${masses.length} of ${taken} collected events pass your cuts.`;
  for (const id of ["one", "more", "all"]) $(id).disabled = taken >= events.length;
  result = window && measure(masses, window, RANGE);
  $("verdict").textContent = "";
  $("candidates").hidden = !result?.clear;
  if (!window) $("result").textContent = taken ? "Drag across the chart to mark a window around the peak." : "Collect some events first.";
  else if (result.problem) $("result").textContent = result.problem;
  else {
    const { inside, background, signal, error, clear } = result;
    $("result").textContent = `${inside} events in the window. The strips beside it say ${background.toFixed(1)} of them are background. Left over: ${signal.toFixed(0)} ± ${error.toFixed(0)}. `
      + (clear ? `Their mass: ${(result.mass * 1000).toFixed(0)} ± ${Math.max(1, result.massError * 1000).toFixed(0)} MeV.` : "That could be chance. Collect more events, change the cuts or move the window.");
  }
}

function compare(key, name) {
  const known = PDG.particles[key].mass;
  const off = Math.abs(result.mass - known.value);
  const errors = off / result.massError;
  const gap = `${name} has a mass of ${format.mass(known)}. You are ${(off * 1000).toFixed(0)} MeV away, ${errors.toFixed(1)} times your uncertainty.`;
  const match = errors < 3 || off / known.value < 0.005;
  $("verdict").textContent = !match ? `${gap} Not this one.`
    : key !== "J/psi" ? `${gap} It fits.`
    : `${gap} You found the J/ψ: a charm quark bound to its own antiquark. Two teams found it independently in 1974.`;
}

for (const [key, name] of CANDIDATES) {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = name;
  b.addEventListener("click", () => compare(key, name));
  $("names").append(b);
}
$("one").addEventListener("click", () => take(1));
$("more").addEventListener("click", () => take(100));
$("all").addEventListener("click", () => take(events.length));
for (const input of document.querySelectorAll(".cuts input, .cuts select, #from, #to")) input.addEventListener("input", update);
themeSwitch(() => {
  view.retheme();
  chart.redraw();
});

try {
  const response = await fetch("data/cms-301/dimuon-Jpsi.csv");
  if (!response.ok) throw new Error(String(response.status));
  events = parseEvents(await response.text());
  take(1);
} catch {
  $("sum").textContent = "The event file did not load. Check the connection and reload the page.";
}
