// What stops a neutrino: only the weak force, and more often the higher its energy.
import { EARTH_COLUMN, NEUTRINO_HITS } from "../data/neutrino.js";

const AVOGADRO = 6.02214076e23; // nucleons in a gram, near enough
const PICOBARN = 1e-36; // cm2
export const LOWEST = 10; // GeV; below this the straight line under the table is no longer good

// Cross section in cm2. Between the rows of the table a straight line in powers of ten; below them it grows evenly with
// energy, as measured; above them the last row, which already stops every neutrino in the Earth.
export function hits(energy) {
  const rows = NEUTRINO_HITS.map(([e, charged, neutral]) => [e, charged + neutral]);
  if (energy <= rows[0][0]) return (rows[0][1] * PICOBARN * energy) / rows[0][0];
  const i = rows.findIndex(([e]) => e >= energy);
  if (i < 0) return rows.at(-1)[1] * PICOBARN;
  const [[e1, s1], [e2, s2]] = [rows[i - 1], rows[i]];
  return s1 * (s2 / s1) ** (Math.log(energy / e1) / Math.log(e2 / e1)) * PICOBARN;
}

// Chance to hit something on a straight way through the centre of the Earth.
export const earthChance = (energy) => -Math.expm1(-hits(energy) * EARTH_COLUMN * AVOGADRO);
