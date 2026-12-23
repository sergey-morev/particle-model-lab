import { PAIRS, PLASMA, W_MASS, Z } from "./data/beams.js";
import { charged, collide, collision, detail, energies, flattened, fromSpace, makesW, nearZ, taking, wholeCollision, zRate } from "./physics/beams.js";
import { makeRng } from "./physics/rng.js";
import { createBeams, createCurve, createEvent } from "./ui/beams.js";
import * as format from "./ui/format.js";
import { sources } from "./ui/sources.js";
import { themeSwitch } from "./ui/theme.js";

const $ = (id) => document.getElementById(id);
const drawings = [createBeams($("ring")), createEvent($("event")), createCurve($("curve"))];
const [ringView, eventView, curveView] = drawings;
const rng = makeRng(Date.now());
let id = "pp";
let share = 1;
let event = null;

const PROTON_RADIUS = 0.84075e-15; // m, PDG 2026
const KELVIN = 1.160451812e13; // kelvin in one GeV
const STOPS = [["On the Z", Z.mass], ["Pairs of W", 165], ["Record", 209]];

const CAPTIONS = {
  jets: "two jets, from two quarks", electrons: "a pair of electrons", muons: "a pair of muons",
  nothing: "nothing: two neutrinos", probe: "the electron and a jet",
};
const STORY = {
  pp: () => ["A hunt over a wide range",
    "A proton is a bag of quarks and gluons. One from each side meets, with only a part of the energy, and the part is different every time. So one setting searches many masses at once. That is how the Higgs was found. The price: the rest of both protons flies along and adds tracks.",
    "Most collisions are soft and look like this one. A Higgs is very rare."],
  ee: (e) => {
    const [title, text] = makesW(e) ? ["Room for two W", `From ${format.energy(2 * W_MASS)} on there is enough energy for a pair of W particles. LEP went this high to make them. A Z on its own is rare here: the energy is far above its mass.`]
      : nearZ(e) ? ["A clean peak", "Electron and positron vanish together, and all their energy goes into one Z. Nothing is left over, so the event is clean. One Z in five turns into neutrinos and leaves nothing to see. Press Collide a few times."]
        : ["Between the peaks", "All the energy goes into one new pair, but it does not fit the Z. Move to the Z and watch the rate jump."];
    return [title, text, "Light particles radiate in a bend, so electrons stop far below the energy of protons in the same tunnel."];
  },
  ep: (e) => ["A microscope for the proton",
    `The electron has no parts that we know of, so it works as a probe. It hits one quark and bounces off; the quark flies out as a jet. The more it gives, the finer the detail: at most ${format.length(detail(e))} here, ${format.number(PROTON_RADIUS / detail(e))} times smaller than the proton's radius.`,
    "This is how we know how quarks and gluons share a proton. A quark still looks like a point."],
  PbPb: (e) => ["A drop of the early universe",
    `About ${format.number(taking.PbPb)} of the 416 protons and neutrons hit at once and melt into a drop of free quarks and gluons. Such matter filled the universe in its first microseconds. It flows like a nearly perfect liquid, then freezes into about ${format.number(Number(charged("PbPb", e).toPrecision(3)))} charged particles in the middle of the detector alone.`,
    `Its glow was measured at 2.76 TeV: about ${format.number(PLASMA[0] * 1000)} ± ${format.number(PLASMA[1] * 1000)} MeV, or ${((PLASMA[0] * KELVIN) / 1e12).toFixed(1)} trillion degrees. That is an average over the life of the drop.`],
  pO: (e) => ["A cosmic ray in the lab",
    `Protons from space hit nuclei of the air, and oxygen is one of them. This collision is as hard as a cosmic proton of ${format.energy(fromSpace(e))} hitting oxygen at rest. From the ground we see only the shower that follows, so we need to know how it starts.`,
    "The LHC did this for the first time in July 2025."],
};

function rows() {
  const pair = PAIRS[id];
  const [e, each] = [collision(id, share), energies(id, share)];
  const nucleus = pair.beams.some((b) => b.nucleons > 1);
  const list = pair.beams[0] === pair.beams[1] || id === "ee" || id === "pp"
    ? [[`Each ${id === "ee" ? "particle" : pair.beams[0].name}`, `${format.energy(each[0] * Math.max(1, pair.beams[0].nucleons))}${nucleus ? `, or ${format.energy(each[0])} per nucleon` : ""}`]]
    : pair.beams.map((b, i) => [`The ${b.name}`, `${format.energy(each[i] * Math.max(1, b.nucleons))}${b.nucleons > 1 ? `, or ${format.energy(each[i])} per nucleon` : ""}`]);
  list.push([nucleus ? "Two nucleons meet with" : "They meet with", format.energy(e)]);
  if (nucleus) list.push(["All together", format.energy(wholeCollision(id, share))]);
  if (id === "ee") list.push(["Rate of the Z", `${format.percent(Math.min(1, zRate(e) / zRate(Z.mass)))} of the peak`]);
  if (id === "pO") list.push(["Same as from space", format.energy(fromSpace(e))]);
  if (id === "ep") list.push(["Finest detail", format.length(detail(e))]);
  const flat = flattened(id, share);
  pair.beams.forEach((b, i) => {
    if (b.nucleons && (i === 0 || b !== pair.beams[0]) && !(id === "pp" && i)) list.push([`The ${b.name} is`, `${format.number(flat[i])} times flatter than at rest`]);
  });
  const n = charged(id, e);
  if (n) list.push(["Charged particles", id === "ee" ? `about ${format.number(Math.round(n))} when quarks come out` : `about ${format.number(n < 20 ? Number(n.toPrecision(2)) : Number(n.toPrecision(3)))} near 90° to the beam${id === "pO" ? ", our estimate" : id === "PbPb" ? ", head-on" : ""}`]);
  return list;
}

function show(fresh) {
  const pair = PAIRS[id];
  const e = collision(id, share);
  if (fresh) event = collide(id, share, rng);
  for (const b of $("pairs").children) b.setAttribute("aria-pressed", String(b.textContent === pair.name));
  $("energy").min = pair.least;
  $("energy").value = share;
  $("energyText").textContent = `${format.percent(share)} of the record`;
  $("energy").setAttribute("aria-valuetext", `${format.percent(share)} of the record, ${format.energy(e)}`);
  $("stops").hidden = $("scan").hidden = id !== "ee";
  STOPS.forEach(([, at], i) => $("stops").children[i].setAttribute("aria-pressed", String(Math.abs(at - e) < 0.01)));
  $("nuclei").hidden = !pair.beams.some((b) => b.nucleons > 1);
  const [title, text, more] = STORY[id](e);
  $("storyTitle").textContent = title;
  $("storyText").textContent = text;
  $("storyMore").textContent = more;
  $("numbers").replaceChildren(...rows().flatMap(([name, value]) => [Object.assign(document.createElement("dt"), { textContent: name }), Object.assign(document.createElement("dd"), { textContent: value })]));
  const caption = CAPTIONS[event.kind] ?? `about ${format.number(Number(event.tracks.length.toPrecision(3)))} tracks near 90°`;
  ringView.show(pair);
  eventView.show({ ...event, caption }, fresh);
  $("ring").setAttribute("aria-label", `The ${pair.ring} ring with two beams: ${pair.name}.`);
  $("event").setAttribute("aria-label", `A collision seen along the beam: ${caption}.`);
  curveView.show({ lines: [2, 4, 3].map((n) => ({ name: `${n} kinds of neutrino`, main: n === 3, of: (x) => zRate(x, n) })), from: 86, to: 98, high: 50, you: e, rate: zRate(e, 3) });
}

function buttons(box, list, onClick) {
  $(box).replaceChildren(...list.map((name, i) => {
    const b = Object.assign(document.createElement("button"), { type: "button", textContent: name });
    b.addEventListener("click", () => onClick(i));
    return b;
  }));
}
function choose(next) {
  id = next;
  share = id === "ee" ? Z.mass / 209 : 1;
  $("storySources").replaceChildren(sources(PAIRS[id].refs));
  show(true);
}
buttons("pairs", Object.values(PAIRS).map((p) => p.name), (i) => choose(Object.keys(PAIRS)[i]));
buttons("stops", STOPS.map(([name]) => name), (i) => { share = STOPS[i][1] / 209; show(true); });
$("energy").addEventListener("input", () => {
  share = Number($("energy").value);
  if (id === "ee" && Math.abs(share * 209 - Z.mass) < 0.25) share = Z.mass / 209;
  show(true);
});
$("collide").addEventListener("click", () => show(true));
$("badge").append(sources(["pdg-colliders"]));
$("scanSources").append(sources(["lep-z"]));
themeSwitch(() => drawings.forEach((d) => d.redraw()));
addEventListener("resize", () => drawings.forEach((d) => d.redraw()));
choose("pp");
