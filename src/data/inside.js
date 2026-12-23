// What the zoom level shows. Sources are ids in REFERENCES.csv.
import { PDG } from "./pdg.js";

// Electron shells: how many electrons, the principal quantum number and the charge they feel, by the rules of Slater:
// each other electron hides a part of the nucleus. FIRST: in the first shell, arXiv:2005.05904. INNER and SAME: one shell further in, and in the same shell, arXiv:1111.7052.
// For hydrogen this is exact. Nuclear charge radii in fm.
const FIRST = 0.3, INNER = 0.85, SAME = 0.35;
export const ATOMS = {
  hydrogen: { nucleons: 1, radius: PDG.particles.p.radius.value, shells: [[1, 1, 1]], refs: ["hydrogen-solution", "pdg-p"] },
  helium: { nucleons: 4, radius: 1.6786, shells: [[2, 1, 2 - FIRST]], refs: ["slater-k", "helium-radius"] },
  carbon: { nucleons: 12, radius: 2.483, shells: [[2, 1, 6 - FIRST], [4, 2, 6 - 2 * INNER - 3 * SAME]], refs: ["slater-k", "slater-shells", "carbon-radius"] },
};
export const BOHR = 5.29177210544e-11; // m, PDG 2026 table of constants
export const NUCLEON = PDG.particles.p.radius.value; // fm, charge radius of the proton; the neutron is drawn alike
export const PION = PDG.particles["pi+"].radius.value; // fm, charge radius of the charged pion

export const TENSION = 0.89; // GeV per fm, arXiv:hep-lat/0204011
export const BREAKS = 1.224; // fm, arXiv:1902.04006: where the string between two heavy quarks breaks

const [proton, neutron, delta, charged, neutral] = ["p", "n", "Delta", "pi+", "pi0"].map((name) => PDG.particles[name].mass.value);
// Baryons by their quarks and mesons by quark and antiquark. The lightest of each kind, masses in GeV.
export const BARYONS = {
  uud: ["proton", "p", proton], ddu: ["neutron", "n", neutron], uuu: ["Δ⁺⁺", "Δ⁺⁺", delta], ddd: ["Δ⁻", "Δ⁻", delta],
};
export const MESONS = { ud: ["π⁺", charged], du: ["π⁻", charged], uu: ["π⁰", neutral], dd: ["π⁰", neutral] };
