import { FOUR_LEPTON_FILES } from "./data/four-leptons.js";
import { PDG } from "./data/pdg.js";
import { FIELD, luck, luckAnywhere, parseFourLeptons, play, sigmas } from "./physics/higgs.js";
import { histogram, measure } from "./physics/peak.js";
import { makeRng } from "./physics/rng.js";
import { createChance } from "./ui/chance.js";
import * as format from "./ui/format.js";
import { createHistogram } from "./ui/histogram.js";
import { sources } from "./ui/sources.js";
import { themeSwitch } from "./ui/theme.js";
import { createView } from "./ui/view.js";

const $ = (id) => document.getElementById(id);
const RANGE = [70, 190];
const CMS_WINDOW = [121.5, 130.5]; // the signal region of the discovery paper, table 3
const PLAYS = 1000;
const rng = makeRng(Date.now() % 2 ** 31);
const view = createView($("detector"));
const chance = createChance($("chance"));
const chart = createHistogram($("chart"), $("tip"), setWindow);
let events = [];
let taken = 0;
let found = null;
let plays = null;

function setWindow([a, b]) {
  $("from").value = a.toFixed(1);
  $("to").value = b.toFixed(1);
  update();
}

function showEvent({ kind, leptons, total, mass, pairs }) {
  view.show({ id: null, tracks: leptons.map(({ id, p }) => ({ id, p, at: [0, 0, 0] })), reach: kind === "4e" ? 2.1 : undefined }, 0, makeRng(1));
  const momentum = Math.hypot(...total.slice(1));
  const whole = pairs.filter((m) => Math.abs(m - PDG.particles.Z.mass.value) < 10).length;
  $("sum").textContent = `Energy together: ${total[0].toFixed(1)} GeV. Momenta added as arrows: ${momentum.toFixed(1)} GeV. `
    + `Mass of all four: √(${total[0].toFixed(1)}² − ${momentum.toFixed(1)}²) = ${mass.toFixed(1)} GeV. `
    + `The two pairs: ${pairs.map((m) => m.toFixed(1)).join(" and ")} GeV; ${["neither is", "one is", "both are"][whole]} close to the mass of a Z.`;
}

function take(n) {
  if (taken >= events.length) return;
  taken = Math.min(events.length, taken + n);
  showEvent(events[taken - 1]);
  update();
}

function windowNow() {
  const [a, b] = [$("from"), $("to")].map((x) => (x.value === "" ? NaN : Number(x.value)));
  return b - a >= 1 && a >= RANGE[0] && b <= RANGE[1] ? [a, b] : null;
}

const kindNow = () => document.querySelector("[name=kind]:checked").value;
const collected = () => events.slice(0, taken).filter((e) => kindNow() === "any" || e.kind === kindNow()).map((e) => e.mass);

function update() {
  const masses = collected();
  const window = windowNow();
  const width = Number($("width").value);
  chart.show({ bins: histogram(masses, RANGE, width), range: RANGE, width, window, snap: 0.5, ticks: 20, label: "Mass of the four leptons, GeV", curve: null });
  $("count").textContent = `${masses.length} of ${taken} collected events are shown. The files hold ${events.length}.`;
  for (const id of ["one", "more", "all"]) $(id).disabled = taken >= events.length;
  plays = null;
  $("verdict").textContent = $("anywhere").textContent = "";
  found = window && measure(masses, window, RANGE, 2);
  if (found && !found.problem) {
    const all = found.inside + 2 * found.background;
    found = { ...found, all, luck: luck(found.inside, all), window, count: masses.filter((m) => m >= FIELD[0] && m < FIELD[1]).length };
  }
  const bump = found && !found.problem && found.signal > 0;
  $("test").hidden = !bump;
  $("candidates").hidden = !(bump && found.clear);
  if (!window) $("result").textContent = taken ? "Drag across the chart to mark a window around a bump." : "Collect some events first.";
  else if (found.problem) $("result").textContent = found.problem;
  else {
    const { inside, all, background, signal, error, clear } = found;
    $("result").textContent = `${inside} events in the window and ${all - inside} in the two strips beside it. The strips say about ${format.number(background)} of yours are background. `
      + (!bump ? "Nothing stands out here." : `Left over: ${format.number(signal)} ± ${error.toFixed(1)}. `
        + (clear ? `Their mass: ${found.mass.toFixed(1)} ± ${found.massError.toFixed(1)} GeV.` : "Too few to say a mass."));
  }
  if (bump) showChance();
}

function showChance() {
  const { inside, all } = found;
  const counts = plays?.counts ?? new Array(all + 1).fill(0);
  chance.show({ counts, yours: inside });
  const exact = `Computed exactly: ${format.percent(found.luck)}, or ${sigmas(found.luck).toFixed(1)} sigma.`;
  $("odds").textContent = !plays ? `Throw your ${all} events at random into the window and the two strips. How often do ${inside} or more land in the window?`
    : `In ${plays.total.toLocaleString("en-US")} plays, chance put ${inside} or more in the window ${plays.hits === 1 ? "once" : `${plays.hits} times`}. ${exact}`;
}

$("play").addEventListener("click", () => {
  plays ??= { counts: new Array(found.all + 1).fill(0), total: 0, hits: 0 };
  for (let i = 0; i < PLAYS; i++) {
    const k = play(found.all, rng);
    plays.counts[k]++;
    if (k >= found.inside) plays.hits++;
  }
  plays.total += PLAYS;
  showChance();
});

$("look").addEventListener("click", () => {
  const { window: [a, b], count } = found;
  const width = b - a;
  if (a - width < FIELD[0] || b + width > FIELD[1]) {
    $("anywhere").textContent = `This test covers ${FIELD.join(" to ")} GeV, with room for both strips. Your window does not fit there.`;
    return;
  }
  const p = luckAnywhere(count, width, found.luck, rng);
  $("anywhere").textContent = `Spread ${count} events evenly from ${FIELD.join(" to ")} GeV and look for the best window: ${p ? `about ${format.percent(p)} of the plays have` : "none of 1000 plays has"} a bump as good as yours somewhere. `
    + "That is the fair number if you did not know in advance where to look.";
});

function compare(key, name) {
  const { value } = PDG.particles[key].mass;
  const off = Math.abs(found.mass - value);
  const gap = `${name} has a mass of ${format.mass(PDG.particles[key].mass)}. You are ${off.toFixed(1)} GeV away, ${(off / found.massError).toFixed(1)} times your uncertainty.`;
  const fits = off < 3 * found.massError && off / value < 0.03;
  const strong = sigmas(found.luck);
  $("verdict").textContent = !fits ? `${gap} Not this one.`
    : key === "Z" ? `${gap} It fits. A Z that decays to two leptons sometimes makes two more on the way. It shows that your masses come out right, so now look higher.`
    : `${gap} It fits the Higgs. But ${strong.toFixed(1)} sigma is ${strong < 5 ? "not a discovery" : "a lot for so few events"}: physicists ask for 5. In 2012 CMS had 3.2 sigma from four leptons alone and reached 5.0 only together with other decays.`;
}
for (const [key, label] of [["Z", "Z"], ["H", "Higgs"], ["t", "Top quark"]]) {
  const b = Object.assign(document.createElement("button"), { type: "button", textContent: label });
  b.addEventListener("click", () => compare(key, `The ${label === "Higgs" ? "Higgs boson" : label.toLowerCase().replace("z", "Z")}`));
  $("names").append(b);
}

$("one").addEventListener("click", () => take(1));
$("more").addEventListener("click", () => take(25));
$("all").addEventListener("click", () => take(events.length));
$("cms").addEventListener("click", () => setWindow(CMS_WINDOW));
for (const input of document.querySelectorAll("[name=kind], #width, #from, #to")) input.addEventListener("input", update);
$("plotSources").append(sources(["cms-5200", "cms-higgs"]));
themeSwitch(() => {
  view.retheme();
  chart.redraw();
  chance.redraw();
});

update();
try {
  const texts = await Promise.all(FOUR_LEPTON_FILES.map(async (file) => {
    const response = await fetch(file);
    if (!response.ok) throw new Error(String(response.status));
    return response.text();
  }));
  // In the order in which the detector recorded them.
  events = texts.flatMap(parseFourLeptons).sort((a, b) => a.run - b.run || a.event - b.event);
  take(1);
} catch {
  $("sum").textContent = "The event files did not load. Check the connection and reload the page.";
}
