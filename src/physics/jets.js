// A toy jet: the independent fragmentation picture of Field and Feynman (1978), cut down to pions, kaons and one
// heavy meson. It conserves charge, energy and momentum. It is a picture of confinement, not a prediction.
import { anti, species } from "../data/species.js";
import { boost, massOf, momentum, sum } from "./kinematics.js";

const A = 0.77; // shape of the share taken by each hadron
const KT = 0.35; // GeV, sideways kick; our own choice
const STRANGE = 0.3; // how often a strange pair pops up compared with up or down; our own choice
const STOP = 1.2; // GeV, energy where a chain ends; our own choice

function share(rng) {
  // Accept-reject on 1 - a + 3a(1 - z)^2.
  for (;;) {
    const z = rng();
    if (rng() * (1 + 2 * A) < 1 - A + 3 * A * (1 - z) ** 2) return z;
  }
}

// The meson made of a quark and an antiquark, in either order.
export function meson(a, b) {
  const q = Math.max(a, b);
  const other = -Math.min(a, b);
  if (q <= 0 || other <= 0) throw new Error("a meson needs a quark and an antiquark");
  const light = (x) => x < 3;
  if (light(q) && light(other)) return q === other ? 111 : q === 2 ? 211 : -211;
  if (q === other) return 221; // hidden strangeness
  const heavy = Math.max(q, other);
  const mate = Math.min(q, other);
  const up = mate === 2;
  // K+ = u s̄, B+ = u b̄, D+ = c d̄; a strange partner of a heavy quark is drawn as a down quark's.
  if (heavy === 4) return (up ? 421 : 411) * (q === 4 ? 1 : -1);
  const code = { 3: up ? 321 : 311, 5: up ? 521 : 511 }[heavy];
  return other === heavy ? code : -code;
}

function sideways(axis, rng) {
  const helper = Math.abs(axis[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = (v) => v.map((x) => x / Math.hypot(...v));
  const u = unit(cross(axis, helper));
  const v = cross(axis, u);
  const [a, b] = [KT * rng.gauss(), KT * rng.gauss()];
  return u.map((x, i) => a * x + b * v[i]);
}

function chain(parton, rng) {
  const energy = momentum(parton.p);
  const axis = parton.p.slice(1).map((x) => x / energy);
  const hadrons = [];
  let left = energy;
  let end = parton.id;
  do {
    const born = [1, 2, 3][rng.pick([1, 1, STRANGE])];
    const partner = end > 0 ? -born : born;
    const heavy = Math.abs(end) > 3;
    const z = heavy ? 0.6 + 0.35 * rng() : share(rng); // a heavy quark keeps most of its energy
    const kick = sideways(axis, rng);
    hadrons.push({ id: meson(end, partner), v: axis.map((x, i) => z * left * x + kick[i]) });
    left *= 1 - z;
    end = -partner;
  } while (left > STOP);
  return { hadrons, end, rest: axis.map((x) => x * left) };
}

// Turns quarks and antiquarks (equal numbers) into hadrons with the given total four-momentum.
export function hadronise(partons, rng, total = sum(partons.map((x) => x.p))) {
  const m = massOf(total);
  const still = [total[0], -total[1], -total[2], -total[3]];
  const atRest = partons.map((x) => ({ id: x.id, p: boost(x.p, still) }));
  for (let attempt = 0; attempt < 500; attempt++) {
    const chains = atRest.map((x) => chain(x, rng));
    const hadrons = chains.flatMap((x) => x.hadrons);
    const quarks = chains.filter((x) => x.end > 0);
    const antiquarks = chains.filter((x) => x.end < 0);
    if (quarks.length !== antiquarks.length) throw new Error("quarks and antiquarks must pair up");
    quarks.forEach((q, i) => {
      const other = antiquarks[i];
      hadrons.push({ id: meson(q.end, other.end), v: q.rest.map((x, k) => x + other.rest[k]) });
    });
    const masses = hadrons.map((h) => species(h.id).mass);
    if (masses.reduce((s, x) => s + x, 0) > 0.9 * m) continue;
    // Take out the net momentum, then stretch all momenta by one factor until the energy is right.
    const drift = [0, 1, 2].map((k) => hadrons.reduce((s, h) => s + h.v[k], 0) / hadrons.length);
    const v = hadrons.map((h) => h.v.map((x, k) => x - drift[k]));
    const energyAt = (f) => v.reduce((s, x, i) => s + Math.hypot(masses[i], f * Math.hypot(...x)), 0);
    let [low, high] = [0, 1];
    while (energyAt(high) < m) high *= 2;
    for (let i = 0; i < 80; i++) {
      const mid = (low + high) / 2;
      if (energyAt(mid) < m) low = mid;
      else high = mid;
    }
    return v.map((x, i) => {
      const p = x.map((c) => c * high);
      return { id: hadrons[i].id, p: boost([Math.hypot(masses[i], ...p), ...p], total) };
    });
  }
  throw new Error(`no hadrons fit into ${m} GeV`);
}

// A gluon carries colour and anticolour, so it is drawn as a quark and an antiquark flying close together.
// The pair has a little more energy than the gluon; hadronise takes it back when it is given the true total.
export function splitGluon(p, rng) {
  const energy = momentum(p);
  const axis = p.slice(1).map((x) => x / energy);
  const flavour = 1 + rng.pick([1, 1]);
  const z = 0.25 + 0.5 * rng();
  const kick = sideways(axis, rng).map((x) => 6 * x);
  const one = axis.map((x, i) => z * energy * x + kick[i]);
  const two = axis.map((x, i) => (1 - z) * energy * x - kick[i]);
  return [
    { id: flavour, p: [Math.hypot(...one), ...one] },
    { id: anti(flavour), p: [Math.hypot(...two), ...two] },
  ];
}
