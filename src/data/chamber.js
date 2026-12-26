// The cloud chamber: a flat round chamber with a lead plate across the middle, in a magnet. Lengths in cm, momenta in MeV.
import { PDG } from "./pdg.js";

const mass = (id) => PDG.particles[id].mass.value * 1000;

// Materials as in the PDG 2026 tables of muon energy loss: density (g/cm3), Z/A, mean excitation energy (eV), Sternheimer's numbers.
export const AIR = { density: 1.205e-3, za: 0.49919, excitation: 85.7, a: 0.1091, k: 3.3994, x0: 1.7418, x1: 4.2759, c: 10.5961, d0: 0 };
export const LEAD = { density: 11.35, za: 82 / 207.2, excitation: 823, a: 0.0936, k: 3.1608, x0: 0.3776, x1: 3.8073, c: 6.2018, d0: 0.14, radiation: 6.37 };

export const CHAMBER = { radius: 15, plate: 0.6 }; // the 6 mm of lead as in arXiv:1301.4902; the size is our choice
export const FIELD = { least: 0.5, most: 2, start: 1.5 }; // tesla, our choice
export const DROPS = 9; // drawn per cm for a fast particle, our choice

// Momentum on the way in, our choice: enough to come out of the lead, and to tell the kinds apart.
export const KINDS = {
  "e-": { name: "Electron", sign: "e⁻", charge: -1, family: "e", mass: mass("e"), light: true, from: 75, to: 180 },
  "e+": { name: "Positron", sign: "e⁺", charge: 1, family: "e", mass: mass("e"), light: true, from: 75, to: 180 },
  "mu-": { name: "Muon", sign: "μ⁻", charge: -1, family: "mu", mass: mass("mu"), from: 85, to: 120 },
  "mu+": { name: "Antimuon", sign: "μ⁺", charge: 1, family: "mu", mass: mass("mu"), from: 85, to: 120 },
  p: { name: "Proton", sign: "p", charge: 1, family: "p", mass: mass("p"), from: 430, to: 600 },
};
export const FAMILIES = { e: "electron or positron", mu: "muon", p: "proton" };
