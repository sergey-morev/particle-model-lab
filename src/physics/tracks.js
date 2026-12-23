// Paths through a simplified general-purpose detector, seen along the beam. Sizes in metres, field in tesla.
// Radii and field follow CMS, rounded; the barrel is treated as endless, and tracks lose no energy on the way.
export const LAYERS = [
  { name: "tracker", from: 0, to: 1.2 },
  { name: "electromagnetic calorimeter", from: 1.29, to: 1.6 },
  { name: "hadron calorimeter", from: 1.77, to: 2.9 },
  { name: "muon chambers", from: 4, to: 7.4 },
];
export const FIELD = 3.8;
const RETURN_FIELD = -2; // in the iron outside the coil the field points the other way
const COIL = 3;
const STEP = 0.01;

// Radius of the circle, in metres, for transverse momentum in GeV and charge in units of e.
export const bendRadius = (pt, charge = 1, field = FIELD) => pt / (0.299792458 * Math.abs(charge * field));

// How far each kind gets, and what it leaves there. depth is a number in [0, 1) that picks the spot inside the layer.
export function stopFor(kind, p, depth = 0.5) {
  const inside = (layer) => layer.from + depth * (layer.to - layer.from);
  if (kind === "electron" || kind === "photon") return { r: inside(LAYERS[1]), hit: "shower" };
  if (kind === "charged hadron" || kind === "neutral hadron") return { r: inside(LAYERS[2]), hit: "spray" };
  if (kind === "muon" && p < 4) return { r: inside(LAYERS[2]), hit: null }; // too slow to leave the calorimeters
  return { r: LAYERS[3].to, hit: null };
}

// Points [x, y] of the path. charge in units of e. A track that curls up is cut after one and a half turns.
export function trace({ at, p, charge }, stop) {
  let [x, y] = at;
  const pt = Math.hypot(p[1], p[2]);
  if (pt < 1e-9) return { points: [[x, y]], curled: false };
  let phi = Math.atan2(p[2], p[1]);
  const step = charge ? Math.min(STEP, bendRadius(pt, charge) / 40) : 0.05;
  const points = [[x, y]];
  let turned = 0;
  while (Math.hypot(x, y) < stop) {
    // A positive particle in a field that points at the viewer turns clockwise.
    const field = Math.hypot(x, y) < COIL ? FIELD : RETURN_FIELD;
    const turn = charge ? (-0.299792458 * charge * field * step) / pt : 0;
    x += step * Math.cos(phi + turn / 2);
    y += step * Math.sin(phi + turn / 2);
    phi += turn;
    turned += Math.abs(turn);
    points.push([x, y]);
    if (turned > 3 * Math.PI) return { points, curled: true };
  }
  return { points, curled: false };
}
