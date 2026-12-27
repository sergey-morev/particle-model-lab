// The fixed text of Build a collider, Pull a quark and Smash particles. Every number in it stands here once more with the
// place it comes from: typed from the source, or worked out in this file. A new number on a page has to be added here.
import assert from "node:assert/strict";
import { test } from "node:test";
import { links, numbersKnown, saysAll } from "../tools/fixed-text.js";

const PDG = "https://pdg.lbl.gov/2026/reviews/rpp2026-rev-";
const LISTING = "https://pdg.lbl.gov/2026/listings/rpp2026-list-";
const ARXIV = "https://arxiv.org/abs/";

const degrees = 90 - (360 / Math.PI) * Math.atan(Math.exp(-0.5)); // from 90° to where |η| = 0.5
const perNucleon = (6.8 * 82) / 208; // TeV
const fromSpace = (4 * 6.8 * 3.4) / (2 * 0.938272); // s / 2m in PeV, for oxygen at the LHC

const NUMBERS = {
  "collider.html": [
    "the magnets of the LHC reach 8.3 T.", // PDG 2026, table 32.4
    "by the factor γ = 1/√(1 − v²/c²).", "Einstein derived it in 1905.",
    `muons with γ = 29.3 lived 64.4 μs instead of 2.2 μs, ${(64.4 / 2.197).toFixed(0)} times longer.`, // arXiv:hep-ex/0602035
    `and the way is ${(29.3).toFixed(0)} times shorter.`,
    "In 2023 the FASER experiment, 480 m straight ahead of a collision point, reported 153 of them", // arXiv:2303.14185
    "At about 40 TeV the Earth is one absorption length thick: about two in three hit something.", // arXiv:1711.08119; 1 - 1/e = 0.63
    "momentum = 0.3 × field × bending radius, in GeV, tesla and metres.", // PDG 2026, eq. 31.1
    "loses more than 4% per turn. The 4% is our choice; LEP, the largest ring for electrons, lost about 3%.", // PDG 2026, accelerator physics
  ],
  "quarks.html": [
    "Each new femtometre of tube costs the same energy, about 1 GeV.", // PDG 2026, event generators: 1 GeV/fm
    "it is smaller than 0.43 × 10⁻¹⁸ m, so our dots are far too big.", // arXiv:1604.01280: 0.43e-16 cm
    "the distance of 1.22 fm at which a string breaks", // arXiv:1902.04006: 1.224(15) fm
    "Schrödinger in 1926", "Slater, 1930",
    "30% of a charge in the first shell, 85% from one shell further in and 35% in the same shell.", // arXiv:2005.05904, arXiv:1111.7052
  ],
  "beams.html": [
    `near 90° to the beam (|η| < 0.5, about ${degrees.toFixed(0)}° to each side).`,
    "gives about 5 charged particles and a head-on collision of lead about 2,000.", // arXiv:1509.08734: 5.31; arXiv:1512.06104: 1943
    "the 10 TeV plan of a study", // arXiv:2407.12450
    `Lead has 82 charges for 208 nucleons, so each nucleon gets 82/208 of 6.8 TeV. That is ${perNucleon.toFixed(2)} TeV, the number in the table.`,
    "Two beams of energy E₁ and E₂ meet with 2√(E₁E₂).",
    "a proton that meets a nucleon at rest needs s/2m.", `this gives ${fromSpace.toFixed(0)} PeV, as ATLAS says`, // arXiv:2604.05512: 49 PeV
    "the predicted rate at 1.96 TeV", "about 44% look so", // PDG 2026, top quark: 43.8%
    "a fit by two theorists to ALICE data at 2.76 TeV.", // arXiv:1409.3363
  ],
};
for (const [name, list] of Object.entries(NUMBERS)) test(`${name}: every number in the text is that of its source`, () => numbersKnown(name, list));

// Sentences without a number that would teach the wrong thing if one word turned.
test("the three levels explain rings, strings and beams the right way round", () => {
  saysAll("collider.html", [
    "it is shorter along your way", "Sideways nothing changes.", "So the way around shrinks, and the radius stays as it is.", "shrinks only for a particle that flies straight through.",
    "Mass does not enter γ: a heavy and a light particle at the same speed see the same. Mass decides how hard it is to reach that speed.",
    "Seen by the muon its life is normal", "Both views give the same number of turns.", "flat discs, thinner by γ",
    "Magnets turn only what has a charge. A neutrino has none, so no ring can hold it or speed it up. That it starts with the energy of your particle is our choice.",
    "They come from particles made in the collisions.", "the first ever seen directly at a collider.",
    "Neutrinos of low energy cross the Earth almost untouched, but the chance to hit something grows with energy.",
    "Hits that only slow the neutrino down count too. Antineutrinos are caught less often at these energies.",
    "Magnets fill only a part of a ring.", "radiates energy on every turn, and light particles far more than heavy ones.",
    "A ring larger than the Earth is a thought experiment: nobody can build it, and gravity is left out. Far above the limit, the radiation formula gives only a rough size.",
    "Where it bends, magnets stop being the limit and radiation takes over.", "Fainter stars reach further out.",
  ]);
  saysAll("quarks.html", [
    "Two charges pull each other less and less as they part, because their field spreads out. The gluon field gathers into a tube instead.", "The one who pulls pays it.",
    "a quark and an antiquark can appear in it and close both ends. That is how one hadron becomes two, and why quarks are never seen free.",
    "Nobody can hold a quark by hand. In real experiments a hard collision knocks it out.", "a jet of hadrons flies out",
    "Three u or three d quarks make a Δ particle.", "A quark has shown no size so far",
    "The second number is for two very heavy quarks at rest. We borrow it for the light ones, whose string may break earlier or later.",
    "Our choice: the quarks start one proton radius apart, only u and d pairs are born, one break at a time, and if two results are possible we toss a coin. At short distances quarks also attract each other like charges; we leave that out.",
    "Electron clouds: exact for hydrogen", "each electron hides a part of the nucleus from the others",
  ]);
  saysAll("beams.html", [
    "Magnets hold a nucleus by its protons only. Neutrons ride along without charge, so each nucleon gets less energy than a proton on its own.",
    "two beams run in opposite directions", "in truth far thinner than drawn. Sizes are a sketch. HERA had two rings, one for each beam; we draw one.",
    "the detector seen along the beam. Slow particles bend more.", "For electrons and positrons we draw the whole event.",
    "The number of tracks is the average; real collisions differ a lot. Directions and bends are drawn at random.", "are sketches: their directions and numbers of tracks are our choice.",
    "the magnets are the same for every beam, and they hold momentum per charge.", "For protons this is the energy of the whole protons; the quarks that meet have only a part of it.",
    "without photons: those exchanged instead of a Z, and those radiated before the collision. The real curve is lower and leans to the right.",
    "For oxygen we found no such number. We estimate it: about three nucleons of the oxygen are hit", "each adds as much as half a proton collision",
    "which we read between two energies of a table", "We show the top pair with one lepton", "every muon lives a different time, we show the average.",
    "The plasma expands while it glows, so this is not the temperature at the start.",
  ]);
});

test("the links of the three levels lead to the paper that says it", () => {
  assert.deepEqual(links("collider.html"), [
    ["How this follows from the speed of light", `${ARXIV}1302.6965`], ["in 1905", "https://doi.org/10.1002/andp.19053221004"], ["the radius stays as it is", `${ARXIV}gr-qc/0703090`],
    ["muons with γ = 29.3 lived 64.4 μs", `${ARXIV}hep-ex/0602035`], ["flat discs, thinner by γ", `${ARXIV}1802.04801`], ["reported 153 of them", `${ARXIV}2303.14185`],
    ["the chance to hit something grows with energy", `${ARXIV}1106.3723`], ["one absorption length thick", `${ARXIV}1711.08119`], ["the amount of matter on a line through the centre", `${ARXIV}hep-ph/9512364`], ["the measured ones", `${PDG}nu-cross-sections.pdf`],
    ["momentum = 0.3 × field × bending radius", `${PDG}accel-phys-colliders.pdf`], ["the number and length of its magnets", `${PDG}hep-collider-params.pdf`], ["radiates energy on every turn", `${PDG}electromag-relations.pdf`], ["lost about 3%", `${PDG}accel-phys-colliders.pdf`],
    ["the Earth and its orbit", `${PDG}astrophysical-constants.pdf`], ["Neptune's orbit", `${ARXIV}2602.16999`], ["the edge of the Kuiper belt", `${ARXIV}1606.02294`], ["the bright discs of the Milky Way and Andromeda", `${ARXIV}astro-ph/9704216`], ["All references", "REFERENCES.csv"],
  ]);
  assert.deepEqual(links("quarks.html"), [
    ["gathers into a tube", `${PDG}mc-event-gen.pdf`], ["quarks are never seen free", `${PDG}qcd.pdf`],
    ["the proton", `${LISTING}p.pdf`], ["the pion", `${LISTING}pi-plus-minus.pdf`], ["helium", `${ARXIV}2305.11679`], ["carbon", `${ARXIV}2409.08193`], ["a Δ particle", `${LISTING}Delta-1232.pdf`], ["smaller than 0.43 × 10⁻¹⁸ m", `${ARXIV}1604.01280`],
    ["the pull of the string and the way three strings meet", `${ARXIV}hep-lat/0204011`], ["the distance of 1.22 fm at which a string breaks", `${ARXIV}1902.04006`],
    ["as first solved", `${ARXIV}2007.14798`], ["Schrödinger in 1926", "https://doi.org/10.1103/PhysRev.28.1049"], ["Slater, 1930", "https://doi.org/10.1103/PhysRev.36.57"],
    ["30% of a charge in the first shell", `${ARXIV}2005.05904`], ["85% from one shell further in and 35% in the same shell", `${ARXIV}1111.7052`], ["All references", "REFERENCES.csv"],
  ]);
  assert.deepEqual(links("beams.html"), [
    ["flat discs", `${ARXIV}1802.04801`], ["about 5 charged particles", `${ARXIV}1509.08734`], ["about 2,000", `${ARXIV}1512.06104`], ["the whole event", `${PDG}cross-section-plots.pdf`],
    ["the LHC, LEP, HERA and the Tevatron", `${PDG}hep-collider-params.pdf`], ["the 10 TeV plan of a study", `${ARXIV}2407.12450`], ["49 PeV, as ATLAS says", `${ARXIV}2604.05512`],
    ["the formula used at LEP", `${ARXIV}hep-ex/0509008`], ["the measured growth", `${ARXIV}1512.06104`], ["the whole target", `${ARXIV}2604.05512`], ["one nucleon", `${ARXIV}1710.07098`],
    ["the predicted rate at 1.96 TeV", `${PDG}top-quark.pdf`], ["the size of a proton as a target", `${ARXIV}1710.07098`], ["measured with both kinds of beams", `${ARXIV}1512.06104`], ["about 44% look so", `${PDG}top-quark.pdf`],
    ["a fit by two theorists to ALICE data", `${ARXIV}1409.3363`], ["All references", "REFERENCES.csv"],
  ]);
});
