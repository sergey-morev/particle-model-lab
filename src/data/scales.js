// What the collider level offers to choose from. Sources are ids in REFERENCES.csv.
import { PDG } from "./pdg.js";
import { speedFor } from "../physics/collider.js";

const AU = 149597870700; // m
const KPC = 3.0856775814913673e19; // m
const mass = (name) => PDG.particles[name].mass.value;

export const PROTON = 0.93827208943; // GeV, PDG 2026 table of constants
export const MASSES = [["electron", mass("e")], ["muon", mass("mu")], ["proton", PROTON]];
export const MUON_LIFE = PDG.particles.mu.life.value; // s

// Diameters in metres. Galaxies: the bright disc, out to 25 magnitudes per square arcsecond.
export const SIZES = [
  ["LHC", 26659 / Math.PI, "pdg-colliders"],
  ["30 km", 3e4], ["100 km", 1e5], ["1000 km", 1e6],
  ["Earth", 2 * 6378100, "pdg-astro"],
  ["Earth's orbit", 2 * AU, "pdg-astro"],
  ["Neptune's orbit", 60 * AU, "neptune-orbit"],
  ["Kuiper belt", 100 * AU, "kuiper-edge"],
  ["Milky Way", 26.8 * KPC, "goodwin"],
  ["Andromeda", 43.2 * KPC, "goodwin"],
];

// Real rings: PDG 2026, tables 32.2 and 32.4. The fill is the number of dipoles times their length over the circumference.
const machine = (name, particle, energy, around, field, dipoles) => {
  const m = MASSES.find(([p]) => p === particle)[1];
  return { name, particle, energy, ring: { mass: m, u: speedFor(energy, m), size: around / Math.PI, field, fill: dipoles / around } };
};
export const MACHINES = [
  machine("LHC", "proton", 6800, 26659, 8.3, 1232 * 14.3),
  machine("Tevatron", "proton", 980, 6280, 4.4, 774 * 6.12),
  machine("LEP", "electron", 104.5, 26660, 0.135, (3280 / 2) * 11.66),
];
export const LIMITS = { u: [0.1, 1e13], size: [0.1, 3e21], mass: [mass("e"), 200], field: [0.1, 20] };
