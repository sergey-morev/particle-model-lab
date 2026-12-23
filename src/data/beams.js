// The pairs of beams on offer. Top energies are per nucleon, in GeV: PDG 2026, tables 32.2 to 32.5; the muon ring is a plan. Sources are ids in REFERENCES.csv.
import { PDG } from "./pdg.js";
import { MUON_LIFE, PROTON } from "./scales.js";

const kind = (name, short, mass, charge, nucleons, top) => ({ name, short, mass, charge, nucleons, top }); // mass per nucleon, GeV
const U = 0.93149410372; // GeV, atomic mass unit, PDG 2026 table of constants
const point = (particle, name, short, top) => kind(name, short, PDG.particles[particle].mass.value, 1, 0, top);
const electron = (name, short, top) => point("e", name, short, top);
const proton = (top) => kind("proton", "p", PROTON, 1, 1, top);
const lead = kind("lead nucleus", "Pb", U, 82, 208, (6800 * 82) / 208);
const oxygen = kind("oxygen nucleus", "O", U, 8, 16, (6800 * 8) / 16);

// `anti`: draw a bar over the letter. `planned`: nobody has built it.
// `least`: the lowest setting of the energy slider, as a share of the top energy.
export const PAIRS = {
  pp: { name: "proton + proton", beams: [proton(6800), proton(6800)], ring: "LHC", around: 26659, least: 0.1, refs: ["pdg-colliders", "pp-multiplicity", "atlas-higgs"] },
  ee: { name: "electron + positron", beams: [electron("electron", "e⁻", 104.5), electron("positron", "e⁺", 104.5)], ring: "LEP", around: 26660, least: 0.3, refs: ["pdg-colliders", "lep-z", "pdg-multiplicity"] },
  ppbar: { name: "proton + antiproton", beams: [proton(980), { ...proton(980), name: "antiproton", anti: true }], ring: "Tevatron", around: 6280, least: 0.5, refs: ["pdg-colliders", "top-cdf", "top-d0", "pdg-top-review", "glauber"] },
  mumu: { name: "muon + antimuon", beams: [point("mu", "muon", "μ⁻", 5000), point("mu", "antimuon", "μ⁺", 5000)], ring: "a plan", around: 10000, least: 0.3, planned: true, refs: ["muon-collider", "muon-collider-params", "pdg-em"] },
  ep: { name: "electron + proton", beams: [electron("electron", "e⁻", 27.5), proton(920)], ring: "HERA", around: 6336, least: 0.5, refs: ["pdg-colliders", "herapdf", "quark-radius"] },
  PbPb: { name: "lead + lead", beams: [lead, lead], ring: "LHC", around: 26659, least: 0.1, refs: ["pdg-colliders", "pb-multiplicity", "photon-temperature", "heavy-ions"] },
  pO: { name: "proton + oxygen", beams: [proton(6800), oxygen], ring: "LHC", around: 26659, least: 0.1, refs: ["pdg-colliders", "proton-oxygen", "glauber"] },
};

// The Z as measured at LEP, hep-ex/0509008, tables 2.13 and 7.1. Widths in GeV.
export const Z = { mass: 91.1875, width: 2.4952, electron: 0.083985, hadrons: 1.7444, unseen: 0.499, kinds: 2.984 };
export const W_MASS = PDG.particles.W.mass.value;

// Charged particles near 90 degrees to the beam, |eta| < 0.5: measured at one energy (GeV), growing as a power of it.
export const MIDDLE = {
  pp: { count: 5.31, at: 13000, power: 2 * 0.103 }, // arXiv:1509.08734; growth: arXiv:1512.06104
  PbPb: { count: 1943, at: 5020, power: 2 * 0.155, perPair: 10.1 }, // the 5% most central, arXiv:1512.06104
};
export const NUCLEON_TARGET = 67.6; // mb, two nucleons at 5.02 TeV, arXiv:1710.07098
export const OXYGEN_TARGET = 396; // mb, proton on oxygen as seen by ATLAS at 9.62 TeV, arXiv:2604.05512

// Charged pions, kaons and protons in e+e- to hadrons, at the energies of PDG 2026 table 53.1.
export const E_PAIR_COUNTS = [[10, 6.52 + 0.953 + 0.266], [32, 10.3 + 1.48 + 0.64], [91.2, 17.02 + 2.228 + 1.05], [165, 21.24 + 2.82 + 1.41]];
export const PLASMA = [0.304, 0.058]; // GeV, slope of the direct photons at 2.76 TeV, arXiv:1409.3363

export const MUON = { life: MUON_LIFE, heavier: PDG.particles.mu.mass.value / PDG.particles.e.mass.value };
export const TOP = { pairs: 7.16e-9, target: 58.9, light: 0.85 }; // mb at 1.96 TeV: PDG 2026 top review; arXiv:1710.07098, table II, read between 0.9 and 2.76 TeV
export const ANTIPROTONS = 25e10; // collected per hour, PDG 2026, table 32.4
