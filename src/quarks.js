import { ATOMS, BREAKS, NUCLEON, TENSION } from "./data/inside.js";
import { PDG } from "./data/pdg.js";
import { PROTON } from "./data/scales.js";
import { QUARKS, REST, TONNES, cloudRadius, electron, holds, nucleus, outcomes, reach, snap, stored } from "./physics/inside.js";
import { makeRng } from "./physics/rng.js";
import * as format from "./ui/format.js";
import { sources } from "./ui/sources.js";
import { themeSwitch } from "./ui/theme.js";
import { createZoom } from "./ui/zoom.js";

const $ = (id) => document.getElementById(id);
const FM = 1e-15;
const DOTS = 5000;
const rng = makeRng(Date.now() % 2 ** 31);
const NAMES = { p: "proton", n: "neutron" };
const QUARK = { u: "up", d: "down" };

let atom = "helium";
let nucleon = "p";
let pulled = "u";
let distance = REST;
let broken = null;
let half = 1;
let dots = [];
let nucleons = [];
let cloud = 1;
let back = 0;

const view = createZoom($("scene"), {
  onPull: (d) => { cancelAnimationFrame(back); pull(d); },
  onRelease: letGo,
  onZoom: (to) => { half = to; zoomed(); },
});

const nucleusSize = () => Math.max(...nucleons.map((n) => Math.hypot(n.at[0], n.at[1]))) + NUCLEON;
const STAGES = {
  Atom: () => cloud * 1.25,
  Nucleus: () => Math.max(3, nucleusSize() * 1.25) * FM,
  Nucleon: () => 1.7 * FM,
  Quarks: () => 1.05 * FM,
};

function build() {
  const { shells } = ATOMS[atom];
  const count = shells.reduce((s, [n]) => s + n, 0);
  dots = shells.flatMap((shell) => Array.from({ length: Math.round((DOTS * shell[0]) / count) }, () => electron(shell, rng)));
  if (atom === "hydrogen") nucleon = "p";
  nucleons = nucleus(ATOMS[atom], nucleon);
  cloud = cloudRadius(ATOMS[atom]);
  $("zoom").min = -Math.log10(STAGES.Atom() * 1.2);
  $("zoom").max = -Math.log10(STAGES.Quarks());
}

function draw() {
  const stay = [...QUARKS[nucleon]];
  stay.splice(stay.indexOf(pulled), 1);
  view.show({ dots, nucleons, quarks: [...stay, pulled], distance, broken });
}

function pull(to) {
  if (broken) return;
  if (half > 1.15 * FM) view.zoomTo(STAGES.Quarks(), 500);
  distance = to;
  if (!holds(distance)) {
    broken = snap(nucleon, pulled, rng);
    view.zoomTo(view.roomForTwo(), 900);
  }
  show();
}

// The string pulls the quark home.
function letGo() {
  const [from, born] = [distance, performance.now()];
  const step = (t) => {
    if (broken) return;
    const part = Math.min(1, (t - born) / 350);
    distance = REST + (from - REST) * (1 - part) ** 2;
    show();
    if (part < 1) back = requestAnimationFrame(step);
  };
  back = requestAnimationFrame(step);
}

function again() {
  cancelAnimationFrame(back);
  broken = null;
  distance = REST;
}

function stage() {
  if (broken) return "broken";
  if (distance > REST + 1e-3) return "pulling";
  if (half < 1.3 * FM) return "quarks";
  if (half < 2.4 * FM) return "nucleon";
  if (half < nucleusSize() * 8 * FM) return "nucleus";
  return half > cloud / 12 ? "atom" : "empty";
}

// The reference panel: what is on the picture and where the energy comes from.
const GUIDE = {
  atom: () => {
    const small = (ATOMS[atom].radius * FM) / cloud;
    return ["The atom", `Each dot is one place where an electron could be found. The electrons are not balls on orbits. Nine tenths of the cloud lie within ${format.length(cloud)} of the centre. If the atom were 1 km wide, its nucleus would be ${format.length(1000 * small)} wide.`, ATOMS[atom].refs];
  },
  empty: () => ["Almost nothing here", "You are inside the electron cloud, far from everything. The nucleus is still too small to see at this scale. Keep zooming.", ATOMS[atom].refs],
  nucleus: () => ["The nucleus", atom === "hydrogen" ? "The nucleus of hydrogen is a single proton." : `${nucleons.length / 2} protons and ${nucleons.length / 2} neutrons. They are packed here so that the size comes out as measured; the real ones move all the time.`, [ATOMS[atom].refs[1]]],
  nucleon: () => {
    const quarks = [...QUARKS[nucleon]].reduce((s, q) => s + PDG.particles[q].mass.value, 0);
    return [`Inside the ${NAMES[nucleon]}`, `Three quarks: ${[...QUARKS[nucleon]].map((q) => QUARK[q]).join(", ")}. Nobody has photographed them: this is a model. Their own masses add up to ${(1000 * quarks).toFixed(0)} MeV, about ${((100 * quarks) / PROTON).toFixed(0)}% of the ${NAMES[nucleon]}. The rest is energy of motion and of the gluon field. A real ${NAMES[nucleon]} also holds many gluons and short-lived pairs, which we leave out.`, ["pdg-light-quarks", "herapdf"]];
  },
  quarks: () => ["What holds the quarks", "The gluon field between quarks gathers into tubes, or strings. In the computer the three strings meet in the middle. Take the quark on the right and pull.", ["three-quark-string", "pdg-generators"]],
  pulling: () => {
    const [cheapest] = outcomes(nucleon, pulled);
    const enough = stored(distance) >= cheapest.cost;
    return ["Your hand pays", `The string does not get thinner as it gets longer, so it pulls just as hard at any distance. All the work of your hand is stored in it. ${enough ? `By now it holds enough for new particles: ${cheapest.baryon} and ${cheapest.meson} cost ${format.energy(cheapest.cost)}.` : "Let go, and the string pulls the quark home."}`, ["three-quark-string", "pdg-generators"]];
  },
  broken: () => ["The string broke", `Your energy became a new pair: ${QUARK[broken.born]} and anti-${QUARK[broken.born]}. The new quark joined the two that stayed, and the antiquark left with yours. You have a ${broken.baryon} and a ${broken.meson}, and still no quark on its own. Pull again, and you only get more particles.`, ["string-breaking", "pdg-generators"]],
};
let told = "";
function guide() {
  const now = stage();
  const [title, text, refs] = GUIDE[now]();
  if (told === title + text) return;
  told = title + text;
  $("guideTitle").textContent = title;
  $("guide").textContent = text;
  $("guideSources").replaceChildren(sources(refs));
  $("scene").setAttribute("aria-label", `${title}. ${text}`);
}

function zoomed() {
  $("zoom").value = -Math.log10(half);
  $("across").textContent = `${format.length(2 * half)} from top to bottom`;
  $("zoom").setAttribute("aria-valuetext", $("across").textContent);
  const now = { atom: "Atom", nucleus: "Nucleus", nucleon: "Nucleon", quarks: "Quarks", pulling: "Quarks", broken: "Quarks" }[stage()];
  for (const b of $("stages").children) b.setAttribute("aria-pressed", String(b.dataset.stage === now));
  guide();
}

function show() {
  draw();
  for (const b of $("atoms").children) b.setAttribute("aria-pressed", String(b.textContent === atom));
  for (const b of $("nucleons").children) {
    b.setAttribute("aria-pressed", String(b.dataset.kind === nucleon));
    b.disabled = b.dataset.kind === "n" && atom === "hydrogen";
  }
  for (const b of $("flavours").children) b.setAttribute("aria-pressed", String(b.dataset.quark === pulled));
  $("stages").children[2].textContent = NAMES[nucleon][0].toUpperCase() + NAMES[nucleon].slice(1);
  $("pull").value = distance;
  $("pull").disabled = Boolean(broken);
  $("pullText").textContent = `${distance.toFixed(2)} fm`;
  $("again").hidden = !broken;
  const energy = stored(distance);
  const [cheapest] = outcomes(nucleon, pulled);
  const rows = [
    ["Your energy in the string", format.energy(energy)],
    ["The string pulls with", `${TENSION} GeV per fm, the weight of ${TONNES.toFixed(0)} tonnes`],
    ["New particles cost", `${format.energy(cheapest.cost)} at least: enough from ${reach(cheapest.cost).toFixed(2)} fm`],
    ["The string", broken ? "broke" : "holds"],
  ];
  if (broken) rows.push(["Born", `${broken.baryon} + ${broken.meson}`], ["Went into new mass", format.energy(broken.cost)], ["Went into motion", format.energy(energy - broken.cost)]);
  $("numbers").replaceChildren(...rows.flatMap(([name, value]) => [Object.assign(document.createElement("dt"), { textContent: name }), Object.assign(document.createElement("dd"), { textContent: value })]));
  zoomed();
}

function buttons(box, list, onClick) {
  $(box).append(...list.map(([name, data]) => {
    const b = Object.assign(document.createElement("button"), { type: "button", textContent: name });
    Object.assign(b.dataset, data);
    b.addEventListener("click", () => onClick(name, data));
    return b;
  }));
}
buttons("atoms", Object.keys(ATOMS).map((name) => [name, {}]), (name) => {
  again();
  atom = name;
  build();
  show();
  view.zoomTo(STAGES.Atom(), 900);
});
buttons("stages", Object.keys(STAGES).map((name) => [name, { stage: name }]), (name) => {
  again();
  show();
  view.zoomTo(STAGES[name](), 1600);
});
buttons("nucleons", [["proton", { kind: "p" }], ["neutron", { kind: "n" }]], (_, { kind }) => {
  again();
  nucleon = kind;
  build();
  show();
  if (half < 3 * FM) view.zoomTo(STAGES.Quarks(), 400);
});
buttons("flavours", [["up", { quark: "u" }], ["down", { quark: "d" }]], (_, { quark }) => {
  again();
  pulled = quark;
  show();
  view.zoomTo(STAGES.Quarks(), 600);
});
$("zoom").addEventListener("input", () => {
  if (distance > REST) again();
  half = 10 ** -Number($("zoom").value);
  view.zoomAt(half);
  show();
});
Object.assign($("pull"), { min: REST, max: BREAKS, step: (BREAKS - REST) / 200 });
$("pull").addEventListener("input", () => {
  cancelAnimationFrame(back);
  pull(Number($("pull").value));
});
$("again").addEventListener("click", () => {
  again();
  show();
  view.zoomTo(STAGES.Quarks(), 500);
});
themeSwitch(() => view.redraw());

build();
half = STAGES.Atom();
view.zoomAt(half);
show();
