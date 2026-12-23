import { PDG } from "./pdg.js";

// Everything the simulation can put on the screen, by PDG Monte Carlo number. Charge in units of e/3.
// kind decides what the detector does with it.
const mass = (name) => (PDG.particles[name].mass.limit ? 0 : PDG.particles[name].mass.value);
const table = {
  1: ["d", "d̄", -1, "d", "quark"], 2: ["u", "ū", 2, "u", "quark"], 3: ["s", "s̄", -1, "s", "quark"],
  4: ["c", "c̄", 2, "c", "quark"], 5: ["b", "b̄", -1, "b", "quark"], 6: ["t", "t̄", 2, "t", "unstable"],
  11: ["e⁻", "e⁺", -3, "e", "electron"], 12: ["νe", "ν̄e", 0, "nu", "neutrino"],
  13: ["μ⁻", "μ⁺", -3, "mu", "muon"], 14: ["νμ", "ν̄μ", 0, "nu", "neutrino"],
  15: ["τ⁻", "τ⁺", -3, "tau", "unstable"], 16: ["ντ", "ν̄τ", 0, "nu", "neutrino"],
  21: ["g", "g", 0, null, "gluon"], 22: ["γ", "γ", 0, "gamma", "photon"],
  23: ["Z", "Z", 0, "Z", "unstable"], 24: ["W⁺", "W⁻", 3, "W", "unstable"], 25: ["H", "H", 0, "H", "unstable"],
  111: ["π⁰", "π⁰", 0, "pi0", "unstable"], 211: ["π⁺", "π⁻", 3, "pi+", "charged hadron"],
  221: ["η", "η", 0, "eta", "unstable"], 311: ["K⁰", "K̄⁰", 0, "K0", "neutral hadron"],
  321: ["K⁺", "K⁻", 3, "K+", "charged hadron"], 411: ["D⁺", "D⁻", 3, "D+", "unstable"],
  421: ["D⁰", "D̄⁰", 0, "D0", "unstable"], 511: ["B⁰", "B̄⁰", 0, "B0", "unstable"], 521: ["B⁺", "B⁻", 3, "B+", "unstable"],
};
const OWN_ANTI = new Set([21, 22, 23, 25, 111, 221]);

export const anti = (id) => (OWN_ANTI.has(id) ? id : -id);

export function species(id) {
  const entry = table[Math.abs(id)];
  if (!entry) throw new Error(`unknown particle ${id}`);
  const [name, antiName, charge, key, kind] = entry;
  return { id, name: id > 0 ? name : antiName, charge: id > 0 ? charge : 0 - charge, mass: key ? mass(key) : 0, kind };
}
