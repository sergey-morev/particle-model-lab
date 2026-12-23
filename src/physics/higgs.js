// Few events: is a bump in the four-lepton mass a particle or luck?

// One CSV of CERN Open Data record 5200. Each event has two pairs of leptons; CMS wrote their masses as mZ1 and mZ2.
export function parseFourLeptons(text) {
  const [head, ...lines] = text.trim().split(/\r?\n/).map((line) => line.split(","));
  const column = Object.fromEntries(head.map((name, i) => [name, i]));
  return lines.map((cells) => {
    const get = (name) => Number(cells[column[name]]);
    const leptons = [1, 2, 3, 4].map((n) => ({ id: get(`PID${n}`), charge: get(`Q${n}`), p: ["E", "px", "py", "pz"].map((k) => get(k + n)) }));
    const total = [0, 1, 2, 3].map((i) => leptons.reduce((s, l) => s + l.p[i], 0));
    const muons = leptons.filter((l) => Math.abs(l.id) === 13).length;
    const mass = Math.sqrt(Math.max(0, total[0] ** 2 - total[1] ** 2 - total[2] ** 2 - total[3] ** 2));
    return { run: get("Run"), event: get("Event"), kind: ["4e", "", "2e2mu", "", "4mu"][muons], leptons, total, mass, pairs: [get("mZ1"), get("mZ2")], published: get("M") };
  });
}

// Chance that `inside` or more of `all` events fall into the window, if the window and the two strips beside it,
// all three equally wide, are equally likely. It counts in that the background itself is known from few events only.
export function luck(inside, all, share = 1 / 3) {
  if (inside <= 0) return 1;
  let term = share ** all; // all of them inside
  let sum = 0;
  for (let k = all; k >= inside; k--) {
    sum += term;
    term *= (k / (all - k + 1)) * ((1 - share) / share);
  }
  return Math.min(1, sum);
}

// The same chance in standard deviations, as particle physicists quote it: the one-sided tail of a bell curve.
export function sigmas(p) {
  let [low, high] = [-9, 38];
  for (let i = 0; i < 80; i++) {
    const z = (low + high) / 2;
    if (tail(z) > p) low = z;
    else high = z;
  }
  return (low + high) / 2;
}
function tail(z) { // Simpson's rule on the bell curve, from z on
  if (z < 0) return 1 - tail(-z);
  const [n, reach] = [400, 12 / (1 + z / 2)];
  const bell = (t) => Math.exp(-((z + t) ** 2) / 2);
  let sum = bell(0) + bell(reach);
  for (let i = 1; i < n; i++) sum += (i % 2 ? 4 : 2) * bell((reach * i) / n);
  return (sum * reach) / (3 * n) / Math.sqrt(2 * Math.PI);
}

// One play of pure chance: how many of `all` events land in the window.
export function play(all, rng, share = 1 / 3) {
  let inside = 0;
  for (let i = 0; i < all; i++) if (rng() < share) inside++;
  return inside;
}

// Where a bump could have been noticed, in GeV: above the tail of the Z and below the start of Z pairs.
export const FIELD = [104, 166];

// How often pure chance gives a bump as good as p somewhere in the field, for `count` events spread evenly over it
// and a window of this width tried at every step of 1 GeV.
export function luckAnywhere(count, width, p, rng, tries = 1000) {
  const [from, to] = FIELD;
  const known = new Map();
  const chance = (inside, all) => {
    const key = inside * 10000 + all;
    if (!known.has(key)) known.set(key, luck(inside, all));
    return known.get(key);
  };
  let found = 0;
  for (let t = 0; t < tries; t++) {
    const masses = Array.from({ length: count }, () => from + (to - from) * rng());
    for (let a = from + width; a + 2 * width <= to + 1e-9; a++) {
      let [inside, all] = [0, 0];
      for (const m of masses) {
        if (m < a - width || m >= a + 2 * width) continue;
        all++;
        if (m >= a && m < a + width) inside++;
      }
      if (inside * 3 > all && chance(inside, all) <= p * (1 + 1e-9)) {
        found++;
        break;
      }
    }
  }
  return found / tries;
}
