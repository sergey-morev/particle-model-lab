// Finding a particle as a peak in the mass of lepton pairs.

// The CSVs of CERN Open Data, as published. Record 301 gives energies and momenta; in its Type, G is a muon matched from
// the muon chambers inwards ("global") and T one found in the tracker and confirmed by a chamber hit. Record 545 gives
// pt, eta, phi and the momentum of whatever flew close by. mass: that of one lepton, in GeV, for the files without energies.
export function parseEvents(text, mass = 0) {
  const [head, ...lines] = text.trim().split(/\r?\n/).map((line) => line.split(","));
  const column = Object.fromEntries(head.map((name, i) => [name, i]));
  const near = ["iso", "isoTrack", "isoEcal", "isoHcal"].filter((name) => `${name}1` in column);
  return lines.map((cells) => {
    const leptons = ["1", "2"].map((n) => {
      const get = (name) => Number(cells[column[name + n]]);
      const charge = get("Q");
      if ("E1" in column) {
        const p = ["E", "px", "py", "pz"].map(get);
        return { p, pt: Math.hypot(p[1], p[2]), charge };
      }
      const [pt, eta, phi] = ["pt", "eta", "phi"].map(get);
      const p = [Math.hypot(pt * Math.cosh(eta), mass), pt * Math.cos(phi), pt * Math.sin(phi), pt * Math.sinh(eta)];
      return { p, pt, charge, crowd: near.reduce((s, name) => s + get(name), 0) / pt };
    });
    return { global: cells[column.Type] === "GG", leptons, mass: pairMass(leptons[0].p, leptons[1].p), published: Number(cells[column.M]) };
  });
}

export function pairMass(a, b) {
  const [E, x, y, z] = a.map((v, i) => v + b[i]);
  return Math.sqrt(Math.max(0, E * E - x * x - y * y - z * z));
}

// A lepton is alone if what flew close by carries less than this share of its own transverse momentum.
export const ALONE = 0.15;

export function select(events, { charges = "any", global = false, alone = false, pt = 0 } = {}) {
  return events.filter((e) => {
    const same = e.leptons[0].charge === e.leptons[1].charge;
    return (charges === "any" || (charges === "same") === same) && (!global || e.global) && (!alone || e.leptons.every((m) => m.crowd < ALONE)) && e.leptons.every((m) => m.pt >= pt);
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
// A mass is given only if the surplus is `clear` times its own uncertainty.
export function measure(masses, [a, b], [from, to], clear = 3) {
  const width = b - a;
  if (a - width < from - 1e-9 || b + width > to + 1e-9) return { problem: "Too close to the edge: the strips on both sides do not fit." };
  const within = (low, high) => masses.filter((m) => m >= low && m < high);
  const inside = within(a, b);
  const [left, right] = [within(a - width, a).length, within(b, b + width).length];
  const sides = left + right;
  const background = sides / 2;
  const signal = inside.length - background;
  const error = Math.sqrt(inside.length + sides / 4);
  if (signal <= 0 || signal < clear * error) return { inside: inside.length, background, signal, error, clear: false };
  const middle = (a + b) / 2;
  // A sloping background pulls the average towards its high side: by (right - left) * width / 24 in all.
  const pull = ((right - left) * width) / 24;
  const mass = middle + (inside.reduce((s, m) => s + m - middle, 0) - pull) / signal;
  const spread = inside.reduce((s, m) => s + (m - mass) ** 2, 0) + (sides / 4) * (middle - mass) ** 2 + sides * (width / 24) ** 2;
  return { inside: inside.length, background, signal, error, clear: true, mass, massError: Math.sqrt(spread) / signal };
}

// A wide peak leans on the window: its tails reach the strips, and an off-centre window cuts one side short. So the window
// is also tried one step to each side, and the larger change in mass joins the uncertainty.
export function measureWide(masses, [a, b], range, step) {
  const found = measure(masses, [a, b], range);
  if (!found.clear) return found;
  const tries = [-step, step].map((d) => measure(masses, [a + d, b + d], range)).filter((m) => m.clear);
  const windowError = Math.max(0, ...tries.map((m) => Math.abs(m.mass - found.mass)));
  return { ...found, windowError, massError: Math.hypot(found.massError, windowError) };
}

// The peak a perfect detector would show: a Breit-Wigner of full width `gamma` at the measured mass, on an even background.
// Returns events per GeV. Its tails outside the window [a, b] are put back, because the strips took them for background.
export function naturalShape({ signal, background, mass }, [a, b], gamma) {
  const share = (low, high) => (Math.atan((2 * (high - mass)) / gamma) - Math.atan((2 * (low - mass)) / gamma)) / Math.PI;
  const width = b - a;
  const tails = (share(a - width, a) + share(b, b + width)) / 2;
  const total = signal / (share(a, b) - tails);
  const floor = Math.max(0, background - total * tails) / width;
  return (m) => floor + (total * gamma) / (2 * Math.PI) / ((m - mass) ** 2 + gamma ** 2 / 4);
}

// Masses of the four-lepton events in one CSV of CERN Open Data record 5200, as CMS wrote them (column M).
export function fourLeptonMasses(text) {
  const [head, ...lines] = text.trim().split(/\r?\n/).map((line) => line.split(","));
  const column = head.indexOf("M");
  return lines.map((cells) => Number(cells[column]));
}
