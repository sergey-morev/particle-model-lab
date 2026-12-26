import { CHAMBER, FAMILIES, FIELD, KINDS } from "./data/chamber.js";
import { count, cross, density, momentum, radius } from "./physics/chamber.js";
import { makeRng } from "./physics/rng.js";
import { createChamber, createMap } from "./ui/chamber.js";
import * as format from "./ui/format.js";
import { buttons, list, press } from "./ui/parts.js";
import { sources } from "./ui/sources.js";
import { themeSwitch } from "./ui/theme.js";

const $ = (id) => document.getElementById(id);
const drawings = [createChamber($("chamber")), createMap($("map"))];
const [chamberView, mapView] = drawings;
const dice = makeRng(Date.now());
const curves = Object.keys(FAMILIES).map((id) => ({ id, name: { e: "e", mu: "μ", p: "p" }[id], tag: { e: 24, mu: 62, p: 330 }[id], of: (p) => density(p, Object.values(KINDS).find((k) => k.family === id).mass) }));
const HALVES = { upper: "Above the lead", lower: "Below the lead" };
const cm = (r) => `${format.number(Number(r.toPrecision(3)))} cm`;
const mev = (p) => `${format.number(Number(p.toPrecision(2)))} MeV`;

let field = FIELD.start;
let kind, seed, track, way, half, read, named;
let [right, tried] = [0, 0];

// The slider runs evenly in the logarithm: 3 cm to 5 m.
const toRadius = (s) => 3 * (500 / 3) ** s;

const heavier = (id) => format.number(Math.round(KINDS[id].mass / KINDS["e-"].mass));
const PROOF = {
  e: (t) => `It is light, so it flies almost at the speed of light at any momentum here, and leaves few drops. In the lead it throws out photons and loses a large part of its energy at once: this one came in with ${mev(t.before.points.at(-1).p)} and left with ${mev(t.after.points[0].p)}.`,
  mu: (t) => `It is ${heavier("mu-")} times heavier than an electron. With the same bend it is slower, so it leaves more drops. It hardly radiates, so the lead takes only a little: from ${mev(t.before.points.at(-1).p)} to ${mev(t.after.points[0].p)}.`,
  p: (t) => `It is ${heavier("p")} times heavier than an electron, and slow even with ${mev(t.before.points.at(-1).p)}. Slow particles stay longer near each atom and knock out more electrons: the track is thick. The bend is weak, because the momentum is large.`,
};

function story() {
  if (!way) return ["Which way did it fly?", "A track alone does not say where it began. The lead does: inside it the particle loses energy, and then the magnet bends it more. Look for the half with the tighter bend.", ""];
  if (way !== (track.up ? "up" : "down")) return ["Not that way", "Then it would have gained energy inside the lead. Matter slows a particle down, so the half with the tighter bend comes after the lead.", ""];
  if (!named) {
    return ["Now the charge", "The field points at you. Follow the flight: a positive particle turns clockwise, a negative one the other way. Then fit the red circle to both halves, look at the map below and name the particle.",
      read.upper && read.lower ? "" : "Move the slider until the red circle lies on the track."];
  }
  const [mine, truth] = [KINDS[named], KINDS[kind]];
  if (named === kind) return [`Yes: ${truth.name.toLowerCase()}, ${truth.sign}`, PROOF[truth.family](track), kind === "e+" ? "This is how the first antimatter was seen: Carl Anderson found the positron in tracks of cosmic rays in 1932." : "Take a new track, or turn the magnet: the same particle comes again in another field."];
  if (mine.charge !== truth.charge) return ["The charge does not fit", `${mine.name} is ${mine.charge > 0 ? "positive and would turn clockwise" : "negative and would turn against the clock"} on its way ${track.up ? "up" : "down"}.`, ""];
  return ["The drops do not fit", `Compare the red points with the curve of the ${FAMILIES[mine.family]} on the map. Both halves belong on one curve.`, ""];
}

const measured = (name) => read[name] && momentum(read[name], field);

function rows() {
  return Object.entries(HALVES).flatMap(([name, title]) => {
    const { drops, density: n, error } = count(track[name]);
    return [
      [title, read[name] ? `radius ${cm(read[name])}, so momentum ${mev(measured(name))}` : "bend not measured yet"],
      ["Drops there", `${format.number(drops)}, or ${n.toFixed(1)} ± ${Math.max(0.1, error).toFixed(1)} times a fast particle`],
    ];
  });
}

function show(fly) {
  const solved = named === kind;
  press($("ways"), (w) => w === way);
  press($("halves"), (name) => name === half);
  press($("names"), (id) => id === named);
  $("fieldText").textContent = `${field.toFixed(1)} T`;
  $("bendText").textContent = read[half] ? `${cm(read[half])} → ${mev(measured(half))}` : "not measured";
  $("bend").setAttribute("aria-valuetext", $("bendText").textContent);
  const [title, text, more] = story();
  $("storyTitle").textContent = title;
  $("storyText").textContent = text;
  $("storyMore").textContent = more;
  $("score").textContent = tried ? `Named at the first try: ${right} of ${tried}` : "";
  list($("numbers"), rows());
  chamberView.show({ track, half: track[half], reach: read[half], flown: solved }, fly);
  mapView.show({ curves, points: Object.keys(HALVES).filter((name) => read[name]).map((name) => ({ name: name === "upper" ? "above" : "below", p: measured(name), ...count(track[name]) })) });
  $("chamber").setAttribute("aria-label", `A track that crosses the lead plate.${solved ? ` It is ${KINDS[kind].name.toLowerCase()}, flying ${track.up ? "up" : "down"}.` : ` True radius of the bend: ${["upper", "lower"].map((name) => `${cm(radius(track[name].middle.p, field))} ${name === "upper" ? "above" : "below"} the lead`).join(", ")}.`}`);
}

function place() {
  track = cross(kind, field, makeRng(seed));
  read = {};
}

let first = true;
function fresh() {
  kind = Object.keys(KINDS)[dice.pick(Object.keys(KINDS).map(() => 1))];
  seed = Math.floor(dice() * 2 ** 32);
  [way, named, half] = [null, null, "upper"];
  first = true;
  place();
  show();
}

buttons($("ways"), [["Up", "up"], ["Down", "down"]], (next) => { way = next; named = null; show(); });
buttons($("halves"), Object.entries(HALVES).map(([id, name]) => [name, id]), (next) => {
  half = next;
  if (read[half]) $("bend").value = Math.log(read[half] / 3) / Math.log(500 / 3);
  show();
});
buttons($("names"), Object.entries(KINDS).map(([id, k]) => [`${k.name} ${k.sign === "p" ? "" : k.sign}`.trim(), id]), (next) => {
  named = next;
  if (first) { tried++; right += named === kind ? 1 : 0; first = false; }
  if (named === kind) way = track.up ? "up" : "down";
  show(named === kind);
});
$("bend").addEventListener("input", () => { read[half] = toRadius(Number($("bend").value)); show(); });
Object.assign($("field"), { min: FIELD.least, max: FIELD.most, step: 0.1, value: field });
$("field").addEventListener("input", () => { field = Number($("field").value); place(); show(); });
$("fresh").addEventListener("click", fresh);
$("size").textContent = `${2 * CHAMBER.radius} cm`;
$("badge").append(sources(["pdg-matter", "pdg-air", "pdg-lead"]));
$("mapSources").append(sources(["pdg-matter", "pdg-air"]));
themeSwitch(() => drawings.forEach((d) => d.redraw()));
addEventListener("resize", () => drawings.forEach((d) => d.redraw()));
fresh();
