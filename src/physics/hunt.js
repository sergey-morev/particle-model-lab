// Hunting a bump: one try at a window, and events that hold no particle at all.
import { FIELD, luck, luckAnywhere, sigmas } from "./higgs.js";
import { makeRng } from "./rng.js";

export const WIDTHS = [4, 16]; // GeV; our choice: from two blurs of the detector to a quarter of the field

// How often chance alone fills the window at least that well, against the two strips beside it.
export function tryWindow(masses, [a, b]) {
  const width = b - a;
  if (width < WIDTHS[0] || width > WIDTHS[1]) return { problem: `Make the window ${WIDTHS.join(" to ")} GeV wide.` };
  if (a - width < FIELD[0] || b + width > FIELD[1]) return { problem: "Too close to the edge: the strips on both sides do not fit." };
  const count = (from, to) => masses.filter((m) => m >= from && m < to).length;
  const inside = count(a, b);
  const sides = count(a - width, a) + count(b, b + width);
  const p = luck(inside, inside + sides);
  return { inside, sides, luck: p, sigma: inside * 2 > sides ? Math.max(0, sigmas(p)) : 0 };
}

// The same for a bump as good anywhere in the field. The dice are fixed, so the same window always gets the same answer.
export const anywhere = (masses, [a, b], p) => luckAnywhere(masses.length, b - a, p, makeRng(1));

// Masses spread evenly over the field by chance. The same seed gives the same events.
export function madeUp(count, seed) {
  const rng = makeRng(seed);
  return Array.from({ length: count }, () => FIELD[0] + (FIELD[1] - FIELD[0]) * rng());
}

// What still has to be in the table before the end: tries on the real events after looking, and sets without a particle.
export const NEEDED = { looked: 1, sets: 3 };
export function missing(rows) {
  const looked = rows.filter((r) => !r.set && r.when !== "before").length;
  const sets = new Set(rows.filter((r) => r.set).map((r) => r.set)).size;
  const list = [];
  if (looked < NEEDED.looked) list.push("one more window on the real events");
  if (sets < NEEDED.sets) list.push(`${NEEDED.sets - sets} more ${NEEDED.sets - sets === 1 ? "set" : "sets"} without a Higgs`);
  return list;
}

export function toCsv(rows) {
  const head = "row,events,window_from_GeV,window_to_GeV,window_chosen,inside,in_the_strips,chance_here,sigma,chance_anywhere,after_reveal";
  return [head, ...rows.map((r, i) => [i + 1, r.set ? `made up ${r.set}` : "CMS", r.from, r.to, r.when, r.inside, r.sides, r.luck.toPrecision(3), r.sigma.toFixed(2), r.anywhere, r.late ? "yes" : "no"].join(","))].join("\n") + "\n";
}
