// Four-vectors are [E, px, py, pz] in GeV, with c = 1.
export const add = (a, b) => a.map((x, i) => x + b[i]);
export const sum = (list) => list.reduce(add, [0, 0, 0, 0]);
export const momentum = (p) => Math.hypot(p[1], p[2], p[3]);
export const dot = (a, b) => a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3];
export const massOf = (p) => Math.sqrt(Math.max(0, dot(p, p)));

// Takes p from the rest frame of `frame` to the frame where `frame` is measured.
export function boost(p, frame) {
  const m = massOf(frame);
  const along = (p[1] * frame[1] + p[2] * frame[2] + p[3] * frame[3]) / m;
  const k = along / (frame[0] + m) + p[0] / m;
  return [(p[0] * frame[0]) / m + along, p[1] + k * frame[1], p[2] + k * frame[2], p[3] + k * frame[3]];
}

export function direction(rng) {
  const z = 2 * rng() - 1;
  const phi = 2 * Math.PI * rng();
  const r = Math.sqrt(1 - z * z);
  return [r * Math.cos(phi), r * Math.sin(phi), z];
}

// Momentum of each product when mass m decays at rest into a and b.
export function twoBodyMomentum(m, a, b) {
  const under = (m * m - (a + b) ** 2) * (m * m - (a - b) ** 2);
  return under <= 0 ? 0 : Math.sqrt(under) / (2 * m);
}

function twoBody(m, a, b, rng) {
  const p = twoBodyMomentum(m, a, b);
  const n = direction(rng);
  return [
    [Math.hypot(p, a), p * n[0], p * n[1], p * n[2]],
    [Math.hypot(p, b), -p * n[0], -p * n[1], -p * n[2]],
  ];
}

// Products of mass m at rest, spread evenly over phase space (the Raubold-Lynch method).
export function phaseSpace(m, masses, rng) {
  const n = masses.length;
  const total = masses.reduce((s, x) => s + x, 0);
  const free = m - total;
  if (free < 0) throw new Error(`mass ${m} is below the sum of the products ${total}`);
  if (n === 2) return twoBody(m, masses[0], masses[1], rng);
  let ceiling = 1;
  for (let i = 1, low = masses[0]; i < n; i++) {
    ceiling *= twoBodyMomentum(low + free + masses[i], low, masses[i]);
    low += masses[i];
  }
  let steps;
  do {
    const cuts = Array.from({ length: n - 2 }, rng).sort((a, b) => a - b);
    steps = [masses[0]];
    for (let i = 1, base = masses[0]; i < n; i++) {
      base += masses[i];
      steps.push(base + free * (i === n - 1 ? 1 : cuts[i - 1]));
    }
  } while (rng() * ceiling > steps.reduce((w, big, i) => (i ? w * twoBodyMomentum(big, steps[i - 1], masses[i]) : 1), 1));

  const out = new Array(n);
  let frame = [m, 0, 0, 0];
  for (let i = n - 1; i > 0; i--) {
    const [rest, one] = twoBody(steps[i], steps[i - 1], masses[i], rng);
    out[i] = boost(one, frame);
    frame = boost(rest, frame);
  }
  out[0] = frame;
  return out;
}

// l -> l' + antineutrino of l' + neutrino of l, with the V-A matrix element, for a parent without polarisation.
export function leptonDecay(m, lepton, rng) {
  for (;;) {
    const p = phaseSpace(m, [lepton, 0, 0], rng);
    if ((rng() * m ** 4) / 16 < m * p[1][0] * dot(p[0], p[2])) return p;
  }
}
