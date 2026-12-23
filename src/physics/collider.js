// A ring that keeps a charged particle on a circle, and what the particle's speed does to lengths and times.
// Masses and energies in GeV, lengths in metres, fields in tesla. Speed is kept as u = beta * gamma = p / m,
// because beta itself runs out of digits close to the speed of light. The charge is that of a proton or an electron.
import { C } from "./decay.js";
import { ALPHA } from "./waves.js";

const BEND = C / 1e9; // p [GeV/c] = 0.2998 B [T] R [m]
const HBARC = 1.973269804e-16; // GeV m
export const FILL = (1232 * 14.3) / 26659; // share of the LHC ring filled with bending magnets, PDG 2026 table 32.4
export const LOSS_LIMIT = 0.04; // share of its energy a particle may radiate per turn; our choice, LEP lost about 3%

export const gamma = (u) => Math.hypot(1, u);
export const beta = (u) => u / gamma(u);
export const lag = (u) => C / (gamma(u) * (gamma(u) + u)); // how much slower than light, m/s
export const speedFor = (energy, mass) => Math.sqrt((energy / mass) ** 2 - 1);

const bendRadius = (size, fill) => (fill * size) / 2;
export const fieldNeeded = ({ mass, u, size, fill = FILL }) => (mass * u) / (BEND * bendRadius(size, fill));

// Share of the energy radiated in one turn: PDG 2026, eq. 7.10, divided by the energy.
const RADIATION = ((4 * Math.PI) / 3) * ALPHA * HBARC;
export const lossShare = ({ mass, u, size, fill = FILL }) => (RADIATION * u ** 3) / (bendRadius(size, fill) * mass);

// The fastest particle of this mass that the ring can hold, and what stops it from going faster.
export function fastest({ mass, size, field, fill = FILL }) {
  const magnets = (BEND * field * bendRadius(size, fill)) / mass;
  const radiation = Math.cbrt((LOSS_LIMIT * bendRadius(size, fill) * mass) / RADIATION);
  return magnets < radiation ? { u: magnets, limit: "magnets" } : { u: radiation, limit: "radiation" };
}

// The smallest ring that can hold it.
export const smallest = ({ mass, u, field, fill = FILL }) =>
  (2 / fill) * Math.max((mass * u) / (BEND * field), (RADIATION * u ** 3) / (LOSS_LIMIT * mass));

export function holds(ring) {
  if (fieldNeeded(ring) > ring.field * (1 + 1e-9)) return "magnets";
  return lossShare(ring) > LOSS_LIMIT * (1 + 1e-9) ? "radiation" : null;
}

// Lengths along the motion shrink by gamma; lengths across it do not. For the ring that is the way around, not the radius.
export function seen({ u, size }) {
  const [g, around] = [gamma(u), Math.PI * size];
  const turn = around / (beta(u) * C);
  return { across: size / g, around, aroundSeen: around / g, turn, turnSeen: turn / g };
}

// Moves one slider and lets the linked ones follow. A new speed asks for a new ring; anything else sets a new top speed.
export function move(ring, change, linked, limits) {
  const next = { ...ring, ...change };
  if (!linked) return next;
  const within = (x, [from, to]) => Math.min(to, Math.max(from, x));
  if ("u" in change) {
    next.size = within(smallest(next), limits.size);
    next.u = Math.min(next.u, fastest(next).u);
  } else next.u = fastest(next).u;
  next.u = within(next.u, limits.u);
  return next;
}
