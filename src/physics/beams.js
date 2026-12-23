// What two beams give when they meet. Energies in GeV, lengths in metres. Energies of nuclei are per nucleon.
import { E_PAIR_COUNTS, MIDDLE, NUCLEON_TARGET, OXYGEN_TARGET, PAIRS, W_MASS, Z } from "../data/beams.js";
import { PROTON } from "../data/scales.js";

const HBARC = 1.973269804e-16; // GeV m
const NB = 389379.3721; // nb GeV^2

// `share`: energy of both beams as a share of the record. One pair of nucleons meets with this energy; an electron counts as one.
export const energies = (id, share) => PAIRS[id].beams.map((b) => b.top * share);
export const collision = (id, share) => 2 * Math.sqrt(energies(id, share)[0] * energies(id, share)[1]);
export const wholeCollision = (id, share) => collision(id, share) * Math.sqrt(PAIRS[id].beams.reduce((n, b) => n * Math.max(1, b.nucleons), 1));
export const flattened = (id, share) => energies(id, share).map((e, i) => e / PAIRS[id].beams[i].mass);

// Rate of e+e- to Z to hadrons in nb, if there were this many kinds of light neutrinos: hep-ex/0509008, eq. 1.40 and 1.42.
// Photons, their interference with the Z and photons radiated before the collision are left out.
export function zRate(energy, kinds = Z.kinds) {
  const width = Z.width + (kinds - Z.kinds) * (Z.unseen / Z.kinds);
  const top = (12 * Math.PI * Z.electron * Z.hadrons * NB) / (Z.mass * width) ** 2;
  const s = energy ** 2;
  return (top * s * width ** 2) / ((s - Z.mass ** 2) ** 2 + (s * width / Z.mass) ** 2);
}
export const nearZ = (energy) => zRate(energy) > zRate(Z.mass) / 20;
export const makesW = (energy) => energy > 2 * W_MASS;

// The smallest detail an electron can show if it gives all it can to the proton.
export const detail = (energy) => HBARC / energy;

// The energy a proton from space needs to meet a nucleon at rest just as hard.
export const fromSpace = (energy) => energy ** 2 / (2 * PROTON);

// Nucleons that take part: measured per pair in lead; in oxygen our estimate, from how large the targets are.
export const taking = { pp: 2, PbPb: (2 * MIDDLE.PbPb.count) / MIDDLE.PbPb.perPair, pO: 1 + (16 * NUCLEON_TARGET) / OXYGEN_TARGET };

// Charged particles in an average collision: near 90 degrees to the beam, or in the whole event for e+e-. Null: we give no number.
export function charged(id, energy) {
  if (id === "ee") {
    const next = E_PAIR_COUNTS.findIndex(([e]) => e > energy);
    const i = next < 0 ? E_PAIR_COUNTS.length - 1 : Math.max(1, next);
    const [[a, x], [b, y]] = [E_PAIR_COUNTS[i - 1], E_PAIR_COUNTS[i]];
    return x + ((y - x) * Math.log(energy / a)) / Math.log(b / a);
  }
  if (id === "ep") return null;
  const { count, at, power } = MIDDLE[id] ?? MIDDLE.pp;
  return count * (energy / at) ** power * (id === "pO" ? taking.pO / 2 : 1);
}

// One collision, seen along the beam: { kind, tracks: [{ angle, pt, charge, type }] }.
export function collide(id, share, rng) {
  const energy = collision(id, share);
  const turn = () => 2 * Math.PI * rng();
  const sign = () => (rng() < 0.5 ? -1 : 1);
  const soft = (n) => Array.from({ length: n }, () => ({ angle: turn(), pt: 0.15 + rng.exponential(0.5), charge: sign(), type: "hadron" }));
  const jet = (angle, n, pt) => Array.from({ length: n }, () => ({ angle: angle + 0.22 * rng.gauss(), pt: 0.3 + rng.exponential(pt), charge: sign(), type: "hadron" }));
  const angle = turn();
  if (id === "ee") {
    if (nearZ(energy)) {
      const kind = ["jets", "electrons", "muons", "nothing"][rng.pick([Z.hadrons, Z.electron, Z.electron, Z.unseen])];
      if (kind === "nothing") return { kind, tracks: [] };
      if (kind !== "jets") return { kind, tracks: [0, Math.PI].map((side, i) => ({ angle: angle + side, pt: energy / 2, charge: i ? 1 : -1, type: kind.slice(0, -1) })) };
    }
    const n = Math.round(charged(id, energy));
    return { kind: "jets", tracks: [...jet(angle, n >> 1, 3), ...jet(angle + Math.PI, n - (n >> 1), 3)] };
  }
  if (id === "ep") return { kind: "probe", tracks: [{ angle, pt: 40, charge: -1, type: "electron" }, ...jet(angle + Math.PI, 8, 4)] };
  return { kind: id, tracks: soft(Math.round(charged(id, energy))) };
}
