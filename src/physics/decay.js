import { CHANNELS } from "../data/channels.js";
import { PDG } from "../data/pdg.js";
import { anti, species } from "../data/species.js";
import { add, boost, direction, leptonDecay, massOf, momentum, phaseSpace, sum, twoBodyMomentum } from "./kinematics.js";
import { hadronise, splitGluon } from "./jets.js";

export const C = 299792458; // m/s
export const LAUNCH = 2; // GeV, for particles that never decay
export const PARTON = 45; // GeV, for each of two quarks or gluons
export const REACH = 7.4; // m; what lives longer than this is left to the detector

const lifeOf = { 13: PDG.particles.mu.life.value, 15: PDG.particles.tau.life.value, 24: PDG.particles.W.lifeFromWidth, 23: PDG.particles.Z.lifeFromWidth, 25: PDG.particles.H.lifeFromWidth, 6: PDG.particles.t.lifeFromWidth };
export const meanLife = (id) => lifeOf[Math.abs(id)] ?? null;

// D and B mesons have hundreds of decays. Here they fall into a kaon and pions with the right total charge.
function heavyMeson(id) {
  const beauty = Math.abs(id) > 500;
  const charged = species(id).charge !== 0;
  // D contains c, which turns into s: K̄. B contains b̄, which turns into c̄ and then s̄: K.
  const kaon = beauty ? 321 : -321;
  const products = beauty ? [kaon, -211, 211, -211, 111] : [kaon, 211, 111];
  if (charged) products.push(211);
  return products.map((x) => (id > 0 ? x : anti(x)));
}

export function chooseChannel(id, rng) {
  const list = CHANNELS[Math.abs(id)];
  return list[rng.pick(list.map((c) => c.p))];
}

// H -> W W* or Z Z*: together too heavy, so one of the two is lighter than usual (off its mass shell).
const LIGHTEST = 12; // GeV; lighter ones are left out
function virtualPair(m, id, rng) {
  const M = species(id).mass;
  const G = PDG.particles[Math.abs(id) === 24 ? "W" : "Z"].width.value;
  const shape = (x) => (x * x) / ((x * x - M * M) ** 2 + (M * G) ** 2);
  const top = m - M;
  const ceiling = shape(top) * twoBodyMomentum(m, M, LIGHTEST);
  for (;;) {
    const light = LIGHTEST + (top - LIGHTEST) * rng();
    if (rng() * ceiling < shape(light) * twoBodyMomentum(m, M, light)) return rng() < 0.5 ? [M, light] : [light, M];
  }
}

function productsOf(id, m, rng, forced) {
  const kind = Math.abs(id);
  if (kind > 400) {
    const ids = heavyMeson(id);
    return { ids, p: phaseSpace(m, ids.map((x) => species(x).mass), rng) };
  }
  const channel = forced ?? chooseChannel(id, rng);
  let ids = channel.products ?? channel.choose[rng.pick(channel.choose.map((x) => x[1]))][0];
  if (id < 0) ids = ids.map(anti);
  let masses = ids.map((x) => (species(x).kind === "quark" && channel.jets ? 0 : species(x).mass));
  if (channel.virtual) masses = virtualPair(m, ids[0], rng);
  const p = channel.weak ? leptonDecay(m, masses[0], rng) : phaseSpace(m, masses, rng);
  return { ids, p, channel };
}

const visit = (id, p, at, out, rng) => {
  const kind = species(id).kind;
  if (kind === "unstable" || kind === "muon") {
    const tau = meanLife(id);
    const life = tau ? rng.exponential(tau) : 0;
    const flight = (momentum(p) / massOf(p)) * C * life;
    if (kind !== "muon" || flight < REACH) return decayInto(id, p, at, out, rng, life);
  }
  out.tracks.push({ id, p, at });
};

function decayInto(id, p, at, out, rng, life, forced, shared) {
  const m = massOf(p);
  const made = productsOf(id, m, rng, forced);
  const where = at.map((x, i) => x + (p[i + 1] / m) * C * life);
  const moved = made.p.map((x) => boost(x, p));
  if (Math.abs(id) < 100) out.story.push({ id, life, products: made.ids, channel: made.channel });
  const partons = [];
  let total = [0, 0, 0, 0];
  made.ids.forEach((x, i) => {
    const kind = species(x).kind;
    if (kind === "quark" || kind === "gluon") total = add(total, moved[i]);
    if (kind === "quark") partons.push({ id: x, p: moved[i] });
    else if (kind === "gluon") partons.push(...splitGluon(moved[i], rng));
    else visit(x, moved[i], where, out, rng);
  });
  if (shared) shared.push(...partons);
  else if (partons.length) for (const h of hadronise(partons, rng, total)) visit(h.id, h.p, where, out, rng);
  return made.channel;
}

// Top quarks are made in pairs, so the two b quarks have each other to share colour with.
function topPair(id, out, rng, forced) {
  const m = species(id).mass;
  out.start = [2 * m, 0, 0, 0];
  out.charge = 0;
  for (;;) {
    Object.assign(out, { tracks: [], story: [] });
    const partons = [];
    out.life = rng.exponential(meanLife(id));
    out.channel = decayInto(id, [m, 0, 0, 0], [0, 0, 0], out, rng, out.life, forced, partons);
    decayInto(anti(id), [m, 0, 0, 0], [0, 0, 0], out, rng, rng.exponential(meanLife(id)), null, partons);
    if (massOf(sum(partons.map((x) => x.p))) < 20) continue; // too close together to draw as jets
    for (const h of hadronise(partons, rng)) visit(h.id, h.p, [0, 0, 0], out, rng);
    return out;
  }
}

// One drop of a particle in the centre of the detector.
export function drop(id, rng, forced) {
  const { kind, mass, charge } = species(id);
  const out = { id, tracks: [], story: [], life: null, channel: null, start: null };
  const n = direction(rng);
  n[2] = 0; // stable particles and jets start in the plane of the picture
  const flat = n.map((x) => x / Math.hypot(...n));
  if (kind === "quark" || kind === "gluon") {
    const one = [PARTON, ...flat.map((x) => x * PARTON)];
    const two = [PARTON, ...flat.map((x) => -x * PARTON)];
    out.start = [2 * PARTON, 0, 0, 0];
    out.charge = 0; // the partner has the opposite charge
    const partons = kind === "quark" ? [{ id, p: one }, { id: anti(id), p: two }] : [...splitGluon(one, rng), ...splitGluon(two, rng)];
    for (const h of hadronise(partons, rng, out.start)) visit(h.id, h.p, [0, 0, 0], out, rng);
    return out;
  }
  if (Math.abs(id) === 6) return topPair(id, out, rng, forced);
  out.charge = charge;
  if (kind === "unstable" || kind === "muon") {
    out.start = [mass, 0, 0, 0];
    out.life = rng.exponential(meanLife(id));
    out.channel = decayInto(id, out.start, [0, 0, 0], out, rng, out.life, forced);
    return out;
  }
  out.start = [Math.hypot(LAUNCH, mass), ...flat.map((x) => x * LAUNCH)];
  out.tracks.push({ id, p: out.start, at: [0, 0, 0] });
  return out;
}
