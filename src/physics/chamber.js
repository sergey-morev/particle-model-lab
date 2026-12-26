// Charged particles in a cloud chamber: how they lose energy (PDG 2026, review 34), bend, and pass a lead plate.
// Momenta in MeV, lengths in cm. y points up, and the magnetic field points at the viewer.
import { AIR, CHAMBER, DROPS, KINDS, LEAD } from "../data/chamber.js";
import { PDG } from "../data/pdg.js";
import { bendRadius } from "./tracks.js";

const ELECTRON = PDG.particles.e.mass.value * 1000;
const K = 0.307075; // MeV cm2/mol
const CUT = 0.05; // MeV. Harder hits throw out an electron that leaves a track of its own. The value is that of the PDG tables.
const SOFT = 0.01; // photons with a smaller share of the energy are counted together

// Sternheimer's density effect, eq. 34.7.
function screening(bg, { a, k, x0, x1, c, d0 }) {
  const x = Math.log10(bg);
  if (x < x0) return d0 * 10 ** (2 * (x - x0));
  return 2 * Math.LN10 * x - c + (x < x1 ? a * (x1 - x) ** k : 0);
}

// Mean loss by ionization in MeV cm2/g, eq. 34.5; with a cut, only from hits softer than it, eq. 34.11.
export function loss(p, mass, matter, cut = Infinity) {
  const bg = p / mass;
  const gamma = Math.hypot(1, bg);
  const b2 = (bg / gamma) ** 2;
  const most = (2 * ELECTRON * bg * bg) / (1 + (2 * gamma * ELECTRON) / mass + (ELECTRON / mass) ** 2);
  const w = Math.min(cut, most);
  const excitation = matter.excitation * 1e-6;
  return ((K * matter.za) / b2) * (0.5 * Math.log((2 * ELECTRON * bg * bg * w) / excitation ** 2) - (b2 / 2) * (1 + w / most) - screening(bg, matter) / 2);
}

// Drops along the track, against a particle that ionizes least.
const LEAST = Math.min(...Array.from({ length: 60 }, (_, i) => loss(200 + 10 * i, KINDS["mu-"].mass, AIR, CUT)));
export const density = (p, mass) => loss(p, mass, AIR, CUT) / LEAST;

const energyOf = (p, mass) => Math.hypot(p, mass);
const momentumOf = (energy, mass) => (energy > mass ? Math.sqrt(energy ** 2 - mass ** 2) : 0);

// Radius in cm to momentum in MeV: p = 0.3 B R.
export const momentum = (radius, field) => (10 * radius * field) / bendRadius(1, 1, 1);
export const radius = (p, field) => 100 * bendRadius(p / 1000, 1, field);

// Momentum after `path` cm of lead, or 0 if the particle stays inside. Light particles also throw out photons, eq. 34.29.
export function throughLead(p, { mass, light }, path, rng) {
  const steps = 200;
  const step = (path * LEAD.density) / steps;
  const photons = (4 / 3) * Math.log(1 / SOFT) - (4 / 3) * (1 - SOFT) + (1 - SOFT ** 2) / 2; // per radiation length
  let energy = energyOf(p, mass);
  for (let i = 0; i < steps; i++) {
    const now = momentumOf(energy, mass);
    if (now < 5) return 0;
    energy -= loss(now, mass, LEAD) * step;
    if (!light) continue;
    const share = step / LEAD.radiation;
    energy *= 1 - (4 / 3) * SOFT * share;
    if (rng() < photons * share) {
      let y;
      do y = SOFT ** rng(); while (rng() * (4 / 3) > 4 / 3 - (4 / 3) * y + y * y);
      energy *= 1 - y;
    }
  }
  return momentumOf(energy, mass);
}

// Typical angle by which many small pushes turn a particle, eq. 34.16.
export function scatter(p, mass, path) {
  const beta = p / energyOf(p, mass);
  const x = (path * LEAD.density) / LEAD.radiation;
  return (13.6 / (beta * p)) * Math.sqrt(x) * (1 + 0.038 * Math.log(x / beta ** 2));
}

// Follows a particle through the gas from the plate to the wall, or back to the plate. way = -1 follows it back in time.
function follow({ x, y, angle, p }, { mass, charge }, field, way) {
  const step = 0.05;
  const points = [{ x, y, p }];
  const side = Math.sign(y);
  let energy = energyOf(p, mass);
  let turned = 0;
  while (turned < 2 * Math.PI) {
    // A positive particle in a field that points at the viewer turns clockwise.
    const turn = (-charge * way * step) / radius(p, field);
    x += way * step * Math.cos(angle + turn / 2);
    y += way * step * Math.sin(angle + turn / 2);
    if (Math.hypot(x, y) > CHAMBER.radius || y * side < CHAMBER.plate / 2) break;
    angle += turn;
    turned += Math.abs(turn);
    energy -= way * loss(p, mass, AIR) * AIR.density * step;
    p = momentumOf(energy, mass);
    if (p < 5) break;
    points.push({ x, y, p, angle });
  }
  points[0].angle = points[1]?.angle ?? angle;
  return points;
}

// Drops at random places along a path, more of them where the particle ionizes more.
function drops(points, mass, rng) {
  const found = [];
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const mean = DROPS * density(b.p, mass) * Math.hypot(b.x - a.x, b.y - a.y);
    for (let left = rng.exponential(1); left < mean; left += rng.exponential(1)) {
      const at = left / mean;
      found.push({ x: a.x + at * (b.x - a.x) + 0.05 * rng.gauss(), y: a.y + at * (b.y - a.y) + 0.05 * rng.gauss(), at: (i - 1 + at) / (points.length - 1) });
    }
  }
  return found;
}

const long = (points) => points.length > 80; // 4 cm

// One particle that crosses the plate and leaves a readable track on both sides. The same seeded rng gives the same particle in any field.
export function cross(kind, field, rng) {
  const particle = KINDS[kind];
  for (;;) {
    const up = rng() < 0.5 ? 1 : -1;
    const start = { x: 6 * rng() - 3, angle: up * (Math.PI / 2) + 0.5 * (rng() - 0.5), p: particle.from + rng() * (particle.to - particle.from) };
    const path = CHAMBER.plate / Math.abs(Math.sin(start.angle));
    const out = throughLead(start.p, particle, path, rng);
    const kick = rng.gauss();
    if (out < 20) continue;
    const angle = start.angle + kick * scatter(Math.sqrt(start.p * out), particle.mass, path);
    if (Math.abs(Math.sin(angle)) < 0.75 || Math.sign(Math.sin(angle)) !== up) continue;
    const edge = (up * CHAMBER.plate) / 2;
    const before = follow({ ...start, y: -edge }, particle, field, -1).reverse();
    const after = follow({ x: start.x + CHAMBER.plate / Math.tan(start.angle) * up, y: edge, angle, p: out }, particle, field, 1);
    if (!long(before) || !long(after)) continue;
    const halves = [before, after].map((points) => ({ points, drops: drops(points, particle.mass, rng), middle: points[points.length >> 1] }));
    return { kind, up: up > 0, field, before: halves[0], after: halves[1], upper: halves[up > 0 ? 1 : 0], lower: halves[up > 0 ? 0 : 1] };
  }
}

// What counting the drops gives: how dense they are against a fast particle, with the error of counting.
export function count({ points, drops: found }) {
  const ideal = DROPS * 0.05 * (points.length - 1);
  return { drops: found.length, density: found.length / ideal, error: Math.sqrt(found.length) / ideal };
}
