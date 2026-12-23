import { LIMITS, MACHINES, MASSES, MUON_LIFE, SIZES } from "./data/scales.js";
import { beta, fastest, fieldNeeded, gamma, holds, lag, lossShare, move, seen } from "./physics/collider.js";
import { LOWEST, earthChance } from "./physics/neutrino.js";
import { createLimits, createRing, createShrink } from "./ui/collider.js";
import * as format from "./ui/format.js";
import { sources } from "./ui/sources.js";
import { themeSwitch } from "./ui/theme.js";

const $ = (id) => document.getElementById(id);
const LIGHT = 299792458;
const drawings = [createRing($("ring")), createShrink($("shrink")), createLimits($("limits"))];
const [ringView, shrinkView, limitsView] = drawings;
let ring = { ...MACHINES[0].ring };
let linked = true;
let neutrino = false;

const same = (a, b) => Math.abs(a / b - 1) < 1e-6;
const named = (list, value) => list.find(([, x]) => same(x, value))?.[0];
const NAMES = { "Earth": "the Earth", "Milky Way": "the Milky Way", "Kuiper belt": "the Kuiper belt" };

// Sliders run in powers of ten, except the magnets. Near a known value they settle on it.
const near = (list, x, reach) => list.find(([, known]) => Math.abs(Math.log10(x / known)) < reach)?.[1] ?? x;
const SLIDERS = {
  speed: { key: "u", read: (v) => 10 ** v, write: Math.log10 },
  mass: { key: "mass", read: (v) => near(MASSES, 10 ** v, 0.02), write: Math.log10 },
  size: { key: "size", read: (v) => near(SIZES, 10 ** v, 0.02), write: Math.log10 },
  field: { key: "field", read: Number, write: (x) => x },
};

function change(what) {
  ring = move(ring, what, linked, LIMITS);
  show();
}

function verdict() {
  const fails = holds(ring);
  const needs = fieldNeeded(ring);
  const loss = lossShare(ring);
  if (fails === "magnets") return `It flies out. This ring would need magnets of ${format.number(needs)} T, and you have ${ring.field.toFixed(1)} T. Take a larger ring, stronger magnets or a slower particle.`;
  if (fails) return loss > 1 ? "It does not get around. On one turn it would radiate more energy than it has. Stronger magnets do not help; a larger ring or a heavier particle does." : `It spirals in. It radiates ${format.percent(loss)} of its energy on every turn, more than we allow. Take a larger ring or a heavier particle.`;
  const { u, limit } = fastest(ring);
  const top = ring.u > u * 0.999 ? (limit === "magnets" ? " This is the top speed here, and the magnets set it." : " This is the top speed here, and radiation sets it: stronger magnets would not help.") : "";
  return `The ring holds it. The magnets run at ${needs < 0.01 ? "less than 0.01" : format.number(needs)} T.${top}`;
}

// A neutrino with the energy of the particle, sent off from the ring at the same moment.
function neutrinoStory() {
  const energy = ring.mass * gamma(ring.u);
  const chance = earthChance(energy);
  const hit = energy < LOWEST ? "fewer than 1 in 1000" : chance > 0.999 ? "practically all" : format.percent(chance);
  return `It has no charge, so magnets cannot turn it: it leaves in a straight line. In the time of one turn it gets ${format.length(seen(ring).turn * LIGHT)} away. `
    + `Send such neutrinos through the middle of the Earth with the energy of your particle, ${format.energy(energy)}, and ${hit} hit something on the way.`;
}

function rows() {
  const g = gamma(ring.u);
  const view = seen(ring);
  const list = [
    ["Speed", `${format.ofLight(lag(ring.u) / LIGHT)} of light; ${format.slow(lag(ring.u))} slower than light`],
    ["Shrinks by γ", format.number(g)],
    ["Straight through", `${format.length(ring.size)} → ${format.length(view.across)}`],
    ["Once around", `${format.length(view.around)} → ${format.length(view.aroundSeen)}`],
    ["One turn takes", `${format.duration(view.turn)} → ${format.duration(view.turnSeen)}`],
    ["Energy of the particle", format.energy(ring.mass * g)],
    ["Radiates per turn", lossShare(ring) > 1 ? "more than it has" : lossShare(ring) < 1e-9 ? "almost nothing" : `${format.percent(lossShare(ring))} of its energy`],
  ];
  if (named(MASSES, ring.mass) === "muon") list.push(["Turns before it decays", `${format.number((g * MUON_LIFE) / view.turn)} on average, if the ring holds it`]);
  return list;
}

function show() {
  for (const [id, { key, write }] of Object.entries(SLIDERS)) $(id).value = write(ring[key]);
  const [who, what] = [named(MASSES, ring.mass), named(SIZES, ring.size)];
  $("speedText").textContent = `${format.ofLight(lag(ring.u) / LIGHT)} of light`;
  $("massText").textContent = `${format.energy(ring.mass)}${who ? `, ${who}` : ""}`;
  $("sizeText").textContent = `${format.length(ring.size)}${what && !/\d/.test(what) ? `, ${what}` : ""}`;
  $("fieldText").textContent = `${ring.field.toFixed(ring.field < 1 ? 2 : 1)} T`;
  for (const id of ["speed", "mass", "size", "field"]) $(id).setAttribute("aria-valuetext", $(`${id}Text`).textContent);
  for (const [box, value] of [["masses", who], ["sizes", what]]) for (const b of $(box).children) b.setAttribute("aria-pressed", String(b.textContent === value));
  for (const b of $("machines").children) {
    const { ring: real } = MACHINES.find((m) => m.name === b.textContent);
    b.setAttribute("aria-pressed", String(Object.keys(real).every((k) => same(real[k], ring[k]))));
  }
  $("linked").setAttribute("aria-pressed", String(linked));
  $("linked").textContent = linked ? "Linked" : "Not linked";
  $("linkedNote").textContent = linked
    ? "Sliders follow each other, as physics ties them. Move the speed, and the ring grows to hold the particle. Move anything else, and the particle goes as fast as the ring allows."
    : "Each slider moves on its own. The ring may fail to hold the particle.";
  $("neutrino").textContent = neutrino ? "Take the neutrino away" : "Send a neutrino too";
  $("neutrinoBox").hidden = !neutrino;
  if (neutrino) $("neutrinoNote").textContent = neutrinoStory();
  const text = verdict();
  $("verdict").textContent = text;
  $("numbers").replaceChildren(...rows().flatMap(([name, value]) => [Object.assign(document.createElement("dt"), { textContent: name }), Object.assign(document.createElement("dd"), { textContent: value })]));

  const view = seen(ring);
  const place = what && !/\d/.test(what) ? `as wide as ${NAMES[what] ?? what}` : "";
  ringView.show({ size: ring.size, name: place === "as wide as LHC" ? "the LHC" : place, fill: ring.fill, fails: holds(ring), stiff: Math.min(50, fieldNeeded(ring) / ring.field), neutrino: neutrino ? 1 / beta(ring.u) : null });
  shrinkView.show({ size: ring.size, across: view.across, gamma: gamma(ring.u) });
  $("ring").setAttribute("aria-label", `A ring ${format.length(ring.size)} across. ${text}${neutrino ? " A neutrino leaves the ring in a straight line." : ""}`);
  $("shrink").setAttribute("aria-label", `Flying straight through: ${format.length(ring.size)} by our ruler, ${format.length(view.across)} by the particle's.`);
  const top = (mass) => (size) => mass * gamma(fastest({ ...ring, mass, size }).u);
  const lines = MASSES.map(([name, mass]) => ({ name, of: top(mass), main: name === who }));
  if (!who) lines.unshift({ of: top(ring.mass), main: true });
  limitsView.show({
    lines, size: LIMITS.size, energy: [1e-4, 1e16], you: { size: ring.size, energy: ring.mass * gamma(ring.u) },
    points: MACHINES.filter((m) => m.name !== "Tevatron").map((m) => ({ name: m.name, size: m.ring.size, energy: m.energy })),
  });
}

function buttons(box, list, onClick) {
  $(box).replaceChildren(...list.map((name, i) => {
    const b = Object.assign(document.createElement("button"), { type: "button", textContent: name });
    b.addEventListener("click", () => onClick(i));
    return b;
  }));
}
buttons("machines", MACHINES.map((m) => m.name), (i) => { ring = { ...MACHINES[i].ring }; show(); });
buttons("masses", MASSES.map(([name]) => name), (i) => change({ mass: MASSES[i][1] }));
buttons("sizes", SIZES.map(([name]) => name), (i) => change({ size: SIZES[i][1] }));
for (const [id, { key, read, write }] of Object.entries(SLIDERS)) {
  [$(id).min, $(id).max] = LIMITS[key].map(write);
  $(id).addEventListener("input", () => change({ [key]: Math.min(LIMITS[key][1], Math.max(LIMITS[key][0], read($(id).value))) }));
}
$("linked").addEventListener("click", () => {
  linked = !linked;
  if (linked && holds(ring)) ring = move(ring, { size: ring.size }, true, LIMITS);
  show();
});
$("neutrino").addEventListener("click", () => {
  neutrino = !neutrino;
  show();
});
$("neutrinoBox").append(sources(["nu-cross-section", "earth-column"]));
$("badge").append(sources(["einstein-1905", "ring-relativity", "pdg-accelerators"]));
$("sources").append(sources(["pdg-accelerators", "pdg-colliders", "pdg-em"]));
themeSwitch(() => drawings.forEach((d) => d.redraw()));
addEventListener("resize", () => drawings.forEach((d) => d.redraw()));
show();
