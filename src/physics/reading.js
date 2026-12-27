// Reading tracks without being told: the three tracks of a sheet, and what a reading is worth.
import { KINDS } from "../data/chamber.js";
import { cross, momentum, radius } from "./chamber.js";
import { makeRng } from "./rng.js";

export const TRACKS = 3;
export const HALVES = { upper: "above", lower: "below" };
const FIELDS = [1, 1.5, 2]; // tesla, one for each track

// One light particle, one proton and one of any other kind, in an order and in fields that the seed decides.
export function tracks(seed) {
  const rng = makeRng(seed);
  const one = (list) => list[Math.floor(rng() * list.length)];
  const mix = (list) => list.map((x) => [rng(), x]).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
  const kinds = mix([one(["e-", "e+"]), "p", one(["e-", "e+", "mu-", "mu+"])]);
  const fields = mix(FIELDS);
  return kinds.map((kind, i) => cross(kind, fields[i], makeRng(Math.floor(rng() * 2 ** 32))));
}

export const middle = ([tight, wide]) => Math.sqrt(tight * wide);
export const momentumOf = (range, field) => momentum(middle(range), field);

// The flight that two ranges of radii show: the half with the tighter bend comes last. Null if the ranges overlap.
export function shown({ upper, lower }) {
  if (upper[1] < lower[0]) return "up";
  if (lower[1] < upper[0]) return "down";
  return null;
}

// Does the named particle bend this way if it flies like that? In this field a positive one turns clockwise.
const fits = (track, name, way) => KINDS[name].charge * (way === "up" ? 1 : -1) === KINDS[track.kind].charge * (track.up ? 1 : -1);

// A row against the truth. way and name may be "open".
export function judge(row, track) {
  const truth = { name: track.kind, way: track.up ? "up" : "down" };
  const bends = Object.fromEntries(Object.keys(HALVES).map((half) => [half, radius(track[half].middle.p, track.field)]));
  return {
    truth,
    bends,
    held: Object.keys(HALVES).filter((half) => bends[half] >= row[half][0] && bends[half] <= row[half][1]),
    way: row.way === "open" ? "open" : row.way === truth.way ? "right" : "wrong",
    name: row.name === "open" ? "open" : row.name === truth.name ? "right" : KINDS[row.name].family === KINDS[truth.name].family ? "sign" : "wrong",
    clash: row.way !== "open" && row.name !== "open" && !fits(track, row.name, row.way),
    shown: shown(row),
  };
}

export function toCsv(rows) {
  const head = "track,field_T,radius_above_tightest_cm,radius_above_widest_cm,radius_below_tightest_cm,radius_below_widest_cm,momentum_above_MeV,momentum_below_MeV,drops_above,drops_below,flew,particle";
  const cm = (range) => range.map((r) => r.toFixed(1));
  return [head, ...rows.map((r) => [r.track, r.field, ...cm(r.upper), ...cm(r.lower), ...["upper", "lower"].map((half) => momentumOf(r[half], r.field).toFixed(0)), ...r.drops.map((n) => n.toFixed(2)), r.way, r.name].join(","))].join("\n") + "\n";
}
