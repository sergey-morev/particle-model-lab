import { ANTIPROTONS, MUON, PAIRS, PLASMA, TOP, W_MASS, Z } from "./data/beams.js";
import { charged, collide, collision, detail, energies, flattened, fromSpace, makesW, muonLife, muonTurns, nearZ, perTopPair, taking, wholeCollision, zRate } from "./physics/beams.js";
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
let rare = false;

const PROTON_RADIUS = 0.84075e-15; // m, PDG 2026
const KELVIN = 1.160451812e13; // kelvin in one GeV
const STOPS = [["On the Z", Z.mass], ["Pairs of W", 165], ["Record", 209]];

const CAPTIONS = {
  jets: "two jets, from two quarks", electrons: "a pair of electrons", muons: "a pair of muons",
  nothing: "nothing: two neutrinos", probe: "the electron and a jet",
  "top-electron": "top pair: electron + 4 jets", "top-muon": "top pair: muon + 4 jets", higgs: "a Higgs: two jets of b",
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
  ppbar: () => rare
    ? ["The last quark", "Two top quarks. Each lives too briefly to become a hadron: it turns into a W and a b quark. Here one W gave a lepton and an unseen neutrino, the other two quarks. Purple jets come from b quarks. In 1995 two teams at the Tevatron, CDF and D0, found the top this way.",
      `At the Tevatron ${format.percent(TOP.light)} of the pairs came from a quark meeting an antiquark. At the LHC about 90% come from two gluons.`]
    : ["Matter meets antimatter", "An antiproton has the opposite charge, so the same magnets turn it the other way: one ring holds both beams. And it brings antiquarks along, ready to meet the quarks of the proton. An ordinary collision still looks much like one of two protons.",
      `Antiprotons do not lie around. They had to be made and collected, ${format.number(ANTIPROTONS / 1e9)} billion an hour. That is only ${(ANTIPROTONS * 1.67262192e-12).toFixed(1)} trillionths of a gram.`],
  mumu: () => ["A race against time",
    `Nobody has built this ring yet. A muon is a point like the electron, so all its energy counts, but it is ${format.number(MUON.heavier)} times heavier and radiates ${format.number(Number((MUON.heavier ** 4 / 1e9).toPrecision(2)))} billion times less in the same bend. The trouble: muons decay. At rest they live 2.2 μs. At this speed our clock gives them ${format.duration(muonLife(share))}, enough for about ${format.number(muonTurns(share))} turns.`,
    "The plan is about ten million Higgs particles; the picture shows one that became two b quarks. The decays also send a beam of neutrinos out of the ring, and the study looks for ways to spread it."],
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

// The plot under the numbers, for the pairs that have one.
const SCANS = {
  ee: {
    title: "Count the kinds of neutrinos", refs: ["lep-z"],
    label: "Rate of the Z against energy, for two, three and four kinds of neutrinos. LEP measured three.",
    note: "We cannot see neutrinos here, but each further kind gives the Z one more way to go. The peak gets wider and lower. LEP measured 2.984 ± 0.008 kinds: three.",
    plot: (e) => ({ names: ["Energy of the collision, GeV", "Rate, nb"], lines: [2, 4, 3].map((n) => ({ name: `${n} kinds of neutrino`, main: n === 3, of: (x) => zRate(x, n) })), from: 86, to: 98, step: 2, high: 50, rise: 10, you: e, rate: zRate(e, 3) }),
  },
  mumu: {
    title: "How long the beam lasts", refs: ["muon-collider-params", "pdg-mu"],
    label: "Share of the muons left against the number of turns. With the slow clock of fast muons the beam lasts thousands of turns.",
    note: "Move the energy: faster muons age more slowly, and the beam lasts longer. If muons aged as they do at rest, the beam would be gone before the end of the first turn: that is the thin line at the left edge.",
    plot: () => {
      const [turns, atRest] = [muonTurns(share), muonTurns(share) / flattened("mumu", share)[0]];
      return { names: ["Turns around the ring", "Muons left, %"], lines: [{ of: (x) => 100 * Math.exp(-x / atRest) }, { name: `at ${format.energy(energies("mumu", share)[0])}`, main: true, tag: 3500, of: (x) => 100 * Math.exp(-x / turns) }], from: 0, to: 10000, step: 2000, high: 100, rise: 25, you: null };
    },
  },
};

function rows() {
  const pair = PAIRS[id];
  const [e, each] = [collision(id, share), energies(id, share)];
  const nucleus = pair.beams.some((b) => b.nucleons > 1);
  const [one, two] = pair.beams;
  const twins = one.top === two.top && one.nucleons === two.nucleons;
  const list = twins
    ? [[`Each ${one.name === two.name ? one.name : "particle"}`, `${format.energy(each[0] * Math.max(1, pair.beams[0].nucleons))}${nucleus ? `, or ${format.energy(each[0])} per nucleon` : ""}`]]
    : pair.beams.map((b, i) => [`The ${b.name}`, `${format.energy(each[i] * Math.max(1, b.nucleons))}${b.nucleons > 1 ? `, or ${format.energy(each[i])} per nucleon` : ""}`]);
  list.push([nucleus ? "Two nucleons meet with" : "They meet with", format.energy(e)]);
  if (nucleus) list.push(["All together", format.energy(wholeCollision(id, share))]);
  if (id === "ee") list.push(["Rate of the Z", `${format.percent(Math.min(1, zRate(e) / zRate(Z.mass)))} of the peak`]);
  if (id === "pO") list.push(["Same as from space", format.energy(fromSpace(e))]);
  if (id === "ep") list.push(["Finest detail", format.length(detail(e))]);
  const flat = flattened(id, share);
  pair.beams.forEach((b, i) => {
    if (b.nucleons && !(twins && i)) list.push([one.name !== two.name && twins ? "Each is" : `The ${b.name} is`, `${format.number(flat[i])} times flatter than at rest`]);
  });
  if (id === "ppbar" && share === 1) list.push(["A top pair", `once in ${format.number(Number((perTopPair / 1e9).toPrecision(1)))} billion collisions`]);
  if (id === "mumu") list.push(["Mean life of a muon", `2.2 μs at rest, ${format.duration(muonLife(share))} here`], ["Turns in that time", format.number(muonTurns(share))]);
  const n = charged(id, e);
  if (n) list.push(["Charged particles", id === "ee" ? `about ${format.number(Math.round(n))} when quarks come out` : `about ${format.number(n < 20 ? Number(n.toPrecision(2)) : Number(n.toPrecision(3)))} near 90° to the beam${id === "pO" ? ", our estimate" : id === "PbPb" ? ", head-on" : ""}`]);
  return list;
}

function show(fresh) {
  const pair = PAIRS[id];
  const e = collision(id, share);
  if (fresh) event = collide(id, share, rng, rare);
  for (const b of $("pairs").children) b.setAttribute("aria-pressed", String(b.textContent === pair.name));
  $("energy").min = pair.least;
  $("energy").value = share;
  $("energyText").textContent = `${format.percent(share)} of the ${pair.planned ? "plan" : "record"}`;
  $("energy").setAttribute("aria-valuetext", `${$("energyText").textContent}, ${format.energy(e)}`);
  $("stops").hidden = id !== "ee";
  $("rare").hidden = id !== "ppbar";
  [...$("rare").children].forEach((b, i) => b.setAttribute("aria-pressed", String(Boolean(i) === rare)));
  const scan = SCANS[id];
  $("scan").hidden = !scan;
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
  if (scan) {
    $("scanTitle").textContent = scan.title;
    $("scanNote").textContent = scan.note;
    $("curve").setAttribute("aria-label", scan.label);
    curveView.show(scan.plot(e));
  }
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
  rare = false;
  if (SCANS[id]) $("scanSources").replaceChildren(sources(SCANS[id].refs));
  $("storySources").replaceChildren(sources(PAIRS[id].refs));
  show(true);
}
buttons("pairs", Object.values(PAIRS).map((p) => p.name), (i) => choose(Object.keys(PAIRS)[i]));
buttons("stops", STOPS.map(([name]) => name), (i) => { share = STOPS[i][1] / 209; show(true); });
buttons("rare", ["Ordinary", "With a top pair"], (i) => { rare = i === 1; show(true); });
$("energy").addEventListener("input", () => {
  share = Number($("energy").value);
  if (id === "ee" && Math.abs(share * 209 - Z.mass) < 0.25) share = Z.mass / 209;
  show(true);
});
$("collide").addEventListener("click", () => show(true));
$("badge").append(sources(["pdg-colliders"]));
themeSwitch(() => drawings.forEach((d) => d.redraw()));
addEventListener("resize", () => drawings.forEach((d) => d.redraw()));
choose("pp");
