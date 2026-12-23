// Finding a particle as a peak in the mass of muon pairs.

// The CSV of CERN Open Data record 301, as published. First and second letter of Type: G is a muon matched from the
// muon chambers inwards ("global"), T one found in the tracker and confirmed by a chamber hit.
export function parseEvents(text) {
  const [head, ...lines] = text.trim().split(/\r?\n/).map((line) => line.split(","));
  const column = Object.fromEntries(head.map((name, i) => [name, i]));
  return lines.map((cells) => {
    const muons = ["1", "2"].map((n) => {
      const [E, px, py, pz, charge] = ["E", "px", "py", "pz", "Q"].map((name) => Number(cells[column[name + n]]));
      return { p: [E, px, py, pz], pt: Math.hypot(px, py), charge };
    });
    return { global: cells[column.Type] === "GG", muons, mass: pairMass(muons[0].p, muons[1].p), published: Number(cells[column.M]) };
  });
}

export function pairMass(a, b) {
  const [E, x, y, z] = a.map((v, i) => v + b[i]);
  return Math.sqrt(Math.max(0, E * E - x * x - y * y - z * z));
}

export function select(events, { charges = "any", global = false, pt = 0 } = {}) {
  return events.filter((e) => {
    const same = e.muons[0].charge === e.muons[1].charge;
    return (charges === "any" || (charges === "same") === same) && (!global || e.global) && e.muons.every((m) => m.pt >= pt);
  });
}

export function histogram(masses, [from, to], width) {
  const bins = new Array(Math.round((to - from) / width)).fill(0);
  for (const m of masses) {
    const i = Math.floor((m - from) / width + 1e-9);
    if (i >= 0 && i < bins.length) bins[i]++;
  }
  return bins;
}

// Counts what stands above the background in the window [a, b]. The background is the average of two strips of the
// same width, one on each side, and its slope is their difference. Good for a background that changes evenly there.
export function measure(masses, [a, b], [from, to]) {
  const width = b - a;
  if (a - width < from - 1e-9 || b + width > to + 1e-9) return { problem: "Too close to the edge: the strips on both sides do not fit." };
  const within = (low, high) => masses.filter((m) => m >= low && m < high);
  const inside = within(a, b);
  const [left, right] = [within(a - width, a).length, within(b, b + width).length];
  const sides = left + right;
  const background = sides / 2;
  const signal = inside.length - background;
  const error = Math.sqrt(inside.length + sides / 4);
  if (signal <= 0 || signal < 3 * error) return { inside: inside.length, background, signal, error, clear: false };
  const middle = (a + b) / 2;
  // A sloping background pulls the average towards its high side: by (right - left) * width / 24 in all.
  const pull = ((right - left) * width) / 24;
  const mass = middle + (inside.reduce((s, m) => s + m - middle, 0) - pull) / signal;
  const spread = inside.reduce((s, m) => s + (m - mass) ** 2, 0) + (sides / 4) * (middle - mass) ** 2 + sides * (width / 24) ** 2;
  return { inside: inside.length, background, signal, error, clear: true, mass, massError: Math.sqrt(spread) / signal };
}
