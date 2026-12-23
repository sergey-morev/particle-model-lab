// From an atom down to the quarks, and the string between them. Lengths in fm unless said otherwise, energies in GeV.
import { BARYONS, BOHR, BREAKS, MESONS, NUCLEON, TENSION } from "../data/inside.js";

// One place where an electron could be found, in metres. A Slater orbital r^(n-1) exp(-Z r / n) gives r^(2n) exp(-2 Z r / n)
// for the distance, which is a sum of 2n + 1 exponential steps.
export function electron([, n, charge], rng) {
  let r = 0;
  for (let i = 0; i <= 2 * n; i++) r += rng.exponential(1);
  r *= (n * BOHR) / (2 * charge);
  const c = 2 * rng() - 1;
  const [s, phi] = [Math.sqrt(1 - c * c), 2 * Math.PI * rng()];
  return [r * s * Math.cos(phi), r * s * Math.sin(phi), r * c];
}

// Distance from the nucleus, in metres, that holds this share of the electron cloud.
export function cloudRadius({ shells }, share = 0.9) {
  const within = (r) => {
    let [found, all] = [0, 0];
    for (const [count, n, charge] of shells) {
      const x = (2 * charge * r) / (n * BOHR);
      let [term, sum] = [1, 1];
      for (let k = 1; k <= 2 * n; k++) sum += term *= x / k;
      found += count * (1 - Math.exp(-x) * sum);
      all += count;
    }
    return found / all;
  };
  let [low, high] = [0, 100 * BOHR];
  for (let i = 0; i < 60; i++) {
    const r = (low + high) / 2;
    if (within(r) < share) low = r;
    else high = r;
  }
  return high;
}

// Protons and neutrons packed like balls and spread until the charge radius is the measured one. `first` ends up in front
// and at the origin, because the reader zooms into it.
export function nucleus({ nucleons, radius }, first = "p") {
  const points = [];
  for (let x = -3; x <= 4; x++) for (let y = -3; y <= 4; y++) for (let z = -3; z <= 4; z++) if ((x + y + z) % 2 === 0) points.push([x, y, z]);
  const far = (p) => p.reduce((s, v) => s + (v - 0.5) ** 2, 0);
  const picked = points.sort((a, b) => far(a) - far(b)).slice(0, nucleons);
  const centre = [0, 1, 2].map((i) => picked.reduce((s, p) => s + p[i], 0) / nucleons);
  const moved = picked.map((p) => {
    const [x, y, z] = p.map((v, i) => v - centre[i]);
    const [a, b] = [x * Math.cos(0.5) + z * Math.sin(0.5), z * Math.cos(0.5) - x * Math.sin(0.5)]; // turned, to show its depth
    return [a, y * Math.cos(0.4) - b * Math.sin(0.4), b * Math.cos(0.4) + y * Math.sin(0.4)];
  });
  const spread = Math.sqrt(moved.reduce((s, p) => s + p[0] ** 2 + p[1] ** 2 + p[2] ** 2, 0) / nucleons);
  const scale = spread ? Math.sqrt(radius ** 2 - NUCLEON ** 2) / spread : 0;
  const all = moved.map((p, i) => ({ kind: i % 2 ? "n" : "p", at: p.map((v) => v * scale) }));
  const chosen = all.filter((n) => n.kind === first).reduce((a, b) => (b.at[2] > a.at[2] ? b : a));
  const from = [...chosen.at];
  for (const n of all) n.at = n.at.map((v, i) => v - from[i]);
  return all.sort((a, b) => (a === chosen) - (b === chosen) || a.at[2] - b.at[2]);
}

// Three quarks in a triangle inside the nucleon. REST is how far the pulled one is from the middle of the other two; we
// start from one proton radius. The three strings meet at 120 degrees, so their total length grows exactly as the pull does.
export const REST = NUCLEON;
export const SIDE = REST / 1.5; // from the meeting point of the strings to each quark
export const stored = (distance) => TENSION * (distance - REST);
export const reach = (energy) => REST + energy / TENSION;
export const TONNES = (TENSION * 1.602176634e-10) / 1e-15 / 9.80665 / 1000; // the pull of the string as a weight

const sorted = (quarks) => [...quarks].sort().join("");
const NAMES = Object.fromEntries(Object.entries(BARYONS).map(([quarks, b]) => [sorted(quarks), b]));
export const QUARKS = { p: "uud", n: "ddu" };

// What can be born when the string to the pulled quark breaks: a new pair u + anti-u or d + anti-d. The new quark joins the
// two that stayed, the antiquark leaves with the pulled one.
export function outcomes(nucleon, pulled) {
  const all = [...QUARKS[nucleon]];
  all.splice(all.indexOf(pulled), 1);
  const before = NAMES[sorted(QUARKS[nucleon])][2];
  return ["u", "d"].map((born) => {
    const [name, , mass] = NAMES[sorted([...all, born])];
    const [meson, light] = MESONS[pulled + born];
    return { born, stayed: all, pulled, baryon: name, meson, cost: mass + light - before };
  }).sort((a, b) => a.cost - b.cost);
}
export const holds = (distance) => distance < BREAKS - 1e-9;
export function snap(nucleon, pulled, rng) {
  const possible = outcomes(nucleon, pulled).filter((o) => o.cost <= stored(BREAKS));
  return possible[Math.floor(rng() * possible.length)];
}
