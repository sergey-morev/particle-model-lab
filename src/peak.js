import { PDG } from "./data/pdg.js";
import { makeRng } from "./physics/rng.js";
import { histogram, measure, measureWide, naturalShape, parseEvents, select } from "./physics/peak.js";
import * as format from "./ui/format.js";
import { createHistogram } from "./ui/histogram.js";
import { themeSwitch } from "./ui/theme.js";
import { createView } from "./ui/view.js";

const $ = (id) => document.getElementById(id);
const CHAMBER = 4.8; // m; a muon found in the tracker is drawn to the first chamber only
const SETS = {
  low: {
    file: "data/cms-301/dimuon-Jpsi.csv", lepton: "muon", id: 13, year: 2010, batch: 100,
    range: [2, 5], snap: 0.01, ticks: 0.5, widths: [0.02, 0.05, 0.1], pt: [6, 0.5],
    candidates: [["phi", "φ"], ["J/psi", "J/ψ"], ["psi(2S)", "ψ(2S)"], ["Upsilon(1S)", "Υ(1S)"], ["Z", "Z"]], close: 0.005,
  },
  "high-muons": { file: "data/cms-545/Zmumu.csv", lepton: "muon", id: 13 },
  "high-electrons": { file: "data/cms-545/Zee.csv", lepton: "electron", id: 11, reach: 2.1 },
};
for (const name of ["high-muons", "high-electrons"]) {
  Object.assign(SETS[name], {
    year: 2011, batch: 1000, range: [60, 120], snap: 0.1, ticks: 10, widths: [0.5, 1, 2], pt: [60, 5], shift: 1,
    candidates: [["Upsilon(1S)", "Υ(1S)"], ["W", "W"], ["Z", "Z"], ["H", "H"]], close: 0.015,
  });
}

const digits = () => (set.snap < 0.1 ? 2 : 1);
const view = createView($("detector"));
const chart = createHistogram($("chart"), $("tip"), (w) => {
  $("from").value = w[0].toFixed(digits());
  $("to").value = w[1].toFixed(digits());
  update();
});
let set = SETS.low;
let events = [];
let taken = 0;
let result = null;
let curve = null; // the shape of the named particle, once it is named

function showEvent(event) {
  const tracks = event.leptons.map((m, i) => ({ id: -m.charge * set.id, p: m.p, at: [0, 0, 0], stop: set === SETS.low && !event.global && i === 1 ? CHAMBER : null }));
  view.show({ id: null, tracks, reach: set.reach }, 0, makeRng(1));
  const [a, b] = event.leptons;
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

const cuts = () => ({ charges: document.querySelector("[name=charges]:checked").value, global: set === SETS.low && $("global").checked, alone: set !== SETS.low && $("alone").checked, pt: Number($("pt").value) });

function windowNow() {
  const [a, b] = [$("from"), $("to")].map((x) => (x.value === "" ? NaN : Number(x.value)));
  return b - a >= 2 * set.snap - 1e-9 && a >= set.range[0] && b <= set.range[1] ? [a, b] : null;
}

function draw(masses) {
  const { range, snap, ticks, lepton } = set;
  const width = Number($("width").value);
  chart.show({ bins: histogram(masses, range, width), range, width, window: windowNow(), snap, ticks, label: `Mass of the ${lepton} pair, GeV`, curve });
}

const collected = () => select(events.slice(0, taken), cuts()).map((e) => e.mass);

function update() {
  const masses = collected();
  const window = windowNow();
  curve = null;
  draw(masses);
  $("ptText").textContent = `${Number($("pt").value).toFixed(set.pt[1] < 1 ? 1 : 0)} GeV`;
  $("count").textContent = `${masses.length} of ${taken} collected events pass your cuts.`;
  for (const id of ["one", "more", "all"]) $(id).disabled = taken >= events.length;
  result = window && (set.shift ? measureWide(masses, window, set.range, set.shift) : measure(masses, window, set.range));
  $("verdict").textContent = "";
  $("candidates").hidden = !result?.clear;
  if (!window) $("result").textContent = taken ? "Drag across the chart to mark a window around the peak." : "Collect some events first.";
  else if (result.problem) $("result").textContent = result.problem;
  else {
    const { inside, background, signal, error, clear } = result;
    $("result").textContent = `${inside} events in the window. The strips beside it say ${background.toFixed(set.shift ? 0 : 1)} of them are background. Left over: ${signal.toFixed(0)} ± ${error.toFixed(0)}. `
      + (!clear ? "That could be chance. Collect more events, change the cuts or move the window."
        : !set.shift ? `Their mass: ${(result.mass * 1000).toFixed(0)} ± ${Math.max(1, result.massError * 1000).toFixed(0)} MeV.`
        : `Their mass: ${result.mass.toFixed(2)} ± ${Math.max(0.01, result.massError).toFixed(2)} GeV. Moving the window by ${set.shift} GeV changes it by up to ${result.windowError.toFixed(2)} GeV, and that is counted in.`);
  }
}

function compare(key, name) {
  const { mass: known, width, lifeFromWidth } = PDG.particles[key];
  const off = Math.abs(result.mass - known.value);
  const errors = off / result.massError;
  const away = set.shift ? `${off.toFixed(2)} GeV` : `${(off * 1000).toFixed(0)} MeV`;
  const gap = `${name} has a mass of ${format.mass(known)}. You are ${away} away, ${errors.toFixed(1)} times your uncertainty.`;
  const match = errors < 3 || off / known.value < set.close;
  const found = match && set.shift && key === "Z";
  curve = found ? naturalShape(result, windowNow(), width.value) : null;
  draw(collected());
  $("verdict").textContent = !match ? `${gap} Not this one.`
    : found ? `${gap} You found the Z, first seen at CERN in 1983. The line on the chart is the peak a perfect detector would show. It is ${width.value.toFixed(1)} GeV wide even so, because a Z lives only about ${format.time(lifeFromWidth)}. The rest of the width is mostly blur from the detector.`
    : key === "J/psi" ? `${gap} You found the J/ψ: a charm quark bound to its own antiquark. Two teams found it independently in 1974.`
    : `${gap} It fits.`;
}

// Fits the page to a data set and loads its events.
async function load(name) {
  const chosen = SETS[name] ?? SETS.low;
  set = chosen;
  events = [];
  taken = 0;
  $("set").value = Object.keys(SETS).find((key) => SETS[key] === set);
  for (const part of document.querySelectorAll("[data-for]")) part.hidden = !part.dataset.for.split(" ").includes($("set").value);
  for (const word of document.querySelectorAll(".lepton")) word.textContent = set.lepton;
  $("year").textContent = set.year;
  $("more").textContent = `Add ${set.batch}`;
  $("chart").setAttribute("aria-label", `Histogram of ${set.lepton} pair masses from ${set.range.join(" to ")} GeV`);
  [$("pt").max, $("pt").step] = set.pt;
  $("pt").value = 0;
  $("global").checked = $("alone").checked = false;
  document.querySelector("[name=charges][value=any]").checked = true;
  $("width").replaceChildren(...set.widths.map((w, i) => new Option(w < 0.5 ? `${w * 1000} MeV` : `${w} GeV`, w, i === 1, i === 1)));
  for (const id of ["from", "to"]) {
    [$(id).min, $(id).max] = set.range;
    $(id).step = set.snap;
    $(id).value = "";
  }
  $("names").replaceChildren(...set.candidates.map(([key, label]) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    b.addEventListener("click", () => compare(key, label));
    return b;
  }));
  update();
  for (const id of ["one", "more", "all"]) $(id).disabled = true;
  $("sum").textContent = "Loading the events…";
  try {
    if (!chosen.events) {
      const response = await fetch(chosen.file);
      if (!response.ok) throw new Error(String(response.status));
      chosen.events = parseEvents(await response.text(), PDG.particles[chosen.id === 11 ? "e" : "mu"].mass.value);
    }
    if (set !== chosen) return; // another set was picked meanwhile
    events = chosen.events;
    take(1);
  } catch {
    if (set === chosen) $("sum").textContent = "The event file did not load. Check the connection and reload the page.";
  }
}

$("one").addEventListener("click", () => take(1));
$("more").addEventListener("click", () => take(set.batch));
$("all").addEventListener("click", () => take(events.length));
for (const input of document.querySelectorAll(".cuts input, .cuts select, #from, #to")) input.addEventListener("input", update);
themeSwitch(() => {
  view.retheme();
  chart.redraw();
});

$("set").addEventListener("change", () => { location.hash = $("set").value; });
addEventListener("hashchange", () => load(location.hash.slice(1)));
load(location.hash.slice(1));
