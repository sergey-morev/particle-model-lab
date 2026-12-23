// Pictures of probability that can be computed: atoms, heavy quark pairs, neutrino flavours, light through two slits.
import { PDG } from "../data/pdg.js";

export const ALPHA = 0.0072973525643; // fine-structure constant, PDG 2026 table of constants
const HBARC = 0.1973269804; // GeV fm

// Bohr radius in picometres for a particle of this mass (GeV) around a proton: hbar c / (alpha * reduced mass).
export const bohrRadius = (mass, proton = PDG.particles.p.mass.value) => (HBARC / (ALPHA * ((mass * proton) / (mass + proton)))) / 1000;

// |psi|^2 of hydrogen with m = 0, in units of the Bohr radius, at distance r and polar angle with cosine c.
export const HYDROGEN = {
  "1s": { size: 4, density: (r) => Math.exp(-2 * r) / Math.PI },
  "2s": { size: 11, density: (r) => ((2 - r) ** 2 * Math.exp(-r)) / (32 * Math.PI) },
  "2p": { size: 11, density: (r, c) => (r * c) ** 2 * Math.exp(-r) / (32 * Math.PI) },
  "3d": { size: 22, density: (r, c) => (r ** 4 * (3 * c * c - 1) ** 2 * Math.exp((-2 * r) / 3)) / (39366 * Math.PI) },
};

// A heavy quark and its antiquark in the Cornell potential V = -k/r + r/a^2, without spin and orbital motion.
// Parameters as Eichten and Quigg give them (1995). Returns |R(r)|^2 with r in fm, and the energy in GeV.
const [K, A] = [0.52, 2.34];
export function quarkonium(quarkMass, radialNodes) {
  const h = 0.004;
  const N = Math.round(24 / Math.sqrt(quarkMass) / h);
  const g = (r, E) => quarkMass * (E + K / r - r / (A * A)); // u'' = -g u, reduced mass = quarkMass / 2
  const solve = (E) => {
    const u = new Float64Array(N + 1);
    u[1] = h * (1 - (K * quarkMass * h) / 2);
    u[2] = 2 * h * (1 - K * quarkMass * h);
    let nodes = 0;
    for (let i = 2; i < N; i++) {
      const f = (j) => 1 + (h * h * g(j * h, E)) / 12;
      u[i + 1] = ((12 - 10 * f(i)) * u[i] - f(i - 1) * u[i - 1]) / f(i + 1);
      if (u[i + 1] * u[i] < 0) nodes++;
      if (Math.abs(u[i + 1]) > 1e12) return { u, nodes, end: i + 1 };
    }
    return { u, nodes, end: N };
  };
  let [low, high] = [-6, 6];
  for (let i = 0; i < 60; i++) {
    const E = (low + high) / 2;
    if (solve(E).nodes > radialNodes) high = E;
    else low = E;
  }
  const { u, end } = solve(low);
  // Beyond the classical turning point the true solution only falls; cut where rounding makes it grow again.
  let last = Math.min(end, Math.ceil(((low + Math.sqrt(low * low + (4 * K) / (A * A))) * A * A) / 2 / h));
  while (last < end && Math.abs(u[last + 1]) < Math.abs(u[last])) last++;
  let norm = 0;
  for (let i = 1; i <= last; i++) norm += u[i] * u[i] * h;
  const at = (r) => {
    const x = r / HBARC / h;
    const i = Math.max(1, Math.floor(x));
    if (i >= last) return 0;
    const value = u[i] + (u[i + 1] - u[i]) * Math.max(0, x - i);
    return (value / (Math.max(x, 1) * h)) ** 2 / norm;
  };
  return { energy: low, origin: 1 / norm, density: at };
}

// One global fit with normal mass ordering: PDG 2026 review of neutrino mixing, table 14.7, second column.
const FIT = { s12: 0.308, s23: 0.47, s13: 0.02215, cp: (212 * Math.PI) / 180, m21: 7.49e-5, m32: 2.438e-3 };
const mul = ([a, b], [c, d]) => [a * c - b * d, a * d + b * c];
const conj = ([a, b]) => [a, -b];

const MIXING = (() => {
  const [s12, s23, s13] = [FIT.s12, FIT.s23, FIT.s13].map(Math.sqrt);
  const [c12, c23, c13] = [FIT.s12, FIT.s23, FIT.s13].map((s) => Math.sqrt(1 - s));
  const e = [Math.cos(FIT.cp), Math.sin(FIT.cp)];
  const mix = (a, b) => [a + b * e[0], b * e[1]];
  return [
    [[c12 * c13, 0], [s12 * c13, 0], [s13 * e[0], -s13 * e[1]]],
    [mix(-s12 * c23, -c12 * s23 * s13), mix(c12 * c23, -s12 * s23 * s13), [s23 * c13, 0]],
    [mix(s12 * s23, -c12 * c23 * s13), mix(-c12 * s23, -s12 * c23 * s13), [c23 * c13, 0]],
  ];
})();

// Chance to find each flavour (e, mu, tau) after `path` km per GeV in vacuum: eq. 14.39 and 14.40 of the same review.
export function flavours(from, path, antineutrino = false) {
  const masses = [0, FIT.m21, FIT.m21 + FIT.m32];
  return [0, 1, 2].map((to) => {
    let p = from === to ? 1 : 0;
    for (let i = 1; i < 3; i++) for (let j = 0; j < i; j++) {
      const x = 1.267 * (masses[i] - masses[j]) * path;
      const U = MIXING;
      const product = mul(mul(conj(U[from][i]), U[to][i]), mul(U[from][j], conj(U[to][j])));
      p += -4 * product[0] * Math.sin(x) ** 2 + (antineutrino ? -2 : 2) * product[1] * Math.sin(2 * x);
    }
    return p;
  });
}

// Brightness far behind two slits. Lengths in metres; x across the screen. 1 at the centre.
export const SLITS = { wave: 532e-9, apart: 100e-6, wide: 25e-6, screen: 1 };
export function slits(x, { wave, apart, wide, screen } = SLITS) {
  const angle = (Math.PI * x) / (screen * wave);
  const envelope = x ? Math.sin(angle * wide) / (angle * wide) : 1;
  return (envelope * Math.cos(angle * apart)) ** 2;
}

// Picks points in a square picture, half side `size`, as often as `density(x, y)` says.
export function sampler(density, size, rng, cells = 180) {
  const sums = new Float64Array(cells * cells);
  const step = (2 * size) / cells;
  let total = 0;
  for (let i = 0; i < sums.length; i++) sums[i] = total += density(((i % cells) + 0.5) * step - size, (Math.floor(i / cells) + 0.5) * step - size);
  return () => {
    const wanted = rng() * total;
    let [low, high] = [0, sums.length - 1];
    while (low < high) {
      const middle = (low + high) >> 1;
      if (sums[middle] > wanted) high = middle;
      else low = middle + 1;
    }
    return [((low % cells) + rng()) * step - size, (Math.floor(low / cells) + rng()) * step - size];
  };
}

// Quarks and gluons in the proton at Q^2 = 1.9 GeV^2: HERAPDF2.0 at NNLO, eq. 27-31 and table 6 of the paper.
// Each entry is x times the number of such partons per unit of x.
const form = (x, a, b, c, d = 0, e = 0) => a * x ** b * (1 - x) ** c * (1 + d * x + e * x * x);
const STRANGE = 0.4; // share of strange quarks in the down-type sea
export function proton(x) {
  const [upSea, downSea] = [form(x, 0.161, -0.127, 7.09, 1.58), form(x, 0.269, -0.127, 9.58)];
  const [upValence, downValence] = [form(x, 5.55, 0.811, 4.82, 0, 9.92), form(x, 6.29, 1.03, 4.85)];
  const [ubar, dbar, s] = [upSea, (1 - STRANGE) * downSea, STRANGE * downSea];
  return { u: upValence + ubar, d: downValence + dbar, s, g: form(x, 2.27, -0.062, 5.56) - form(x, 0.167, -0.383, 25), "ū": ubar, "d̄": dbar, "s̄": s };
}

// How often an electron and a positron with total energy E (GeV) make a pair of leptons of this mass, in nanobarn.
// PDG 2026, eq. 51.2 summed over all directions: lowest order, without the pull between the two leptons.
export function pairRate(E, mass) {
  if (E <= 2 * mass) return 0;
  const beta = Math.sqrt(1 - (2 * mass / E) ** 2);
  return (86.8 / E ** 2) * ((beta * (3 - beta ** 2)) / 2);
}
