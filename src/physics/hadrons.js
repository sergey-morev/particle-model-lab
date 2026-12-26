// Which quarks can stay together, what they weigh, and which measured particle they are.
// A bag is a list of letters: u d s c b for quarks, capitals for antiquarks. Masses in MeV.
import { BINDING, IN_BARYONS, IN_MESONS, SPIN, TETRAQUARK, TWIN_SPIN } from "../data/hadron-model.js";
import { HADRONS } from "../data/hadrons.js";
import { PDG } from "../data/pdg.js";

const ORDER = "udscb";
const THIRDS = { u: 2, c: 2, d: -1, s: -1, b: -1 };
export const isQuark = (q) => q === q.toLowerCase();
const flip = (q) => (isQuark(q) ? q.toUpperCase() : q.toLowerCase());
const key = (quarks) => [...quarks].sort((a, b) => isQuark(b) - isQuark(a) || ORDER.indexOf(a.toLowerCase()) - ORDER.indexOf(b.toLowerCase())).join("");

const mass = (sign) => HADRONS.find((h) => h.sign === sign).mass.value;
const tetraquark = { ...TETRAQUARK, spinUnknown: true, mass: { value: mass("D⁰") + mass("D*⁺") - TETRAQUARK.below } };
export const KNOWN = [...HADRONS, tetraquark];

export const charge = (quarks) => quarks.reduce((sum, q) => sum + (isQuark(q) ? THIRDS[q] : -THIRDS[q.toLowerCase()]), 0);

// 0 if the colours can cancel; 1 or 2 if one or two quarks too many are left.
export const leftOver = (quarks) => (((quarks.filter(isQuark).length * 2 - quarks.length) % 3) + 3) % 3;

// Three quarks of one kind must all have their spins the same way: PDG quark model, eq. 15.25.
export const forbidden = (quarks, aligned) => quarks.length === 3 && !aligned && new Set(quarks).size === 1;

// Spin of two or three quarks without orbital motion.
export const spinOf = (quarks, aligned) => (quarks.length === 2 ? (aligned ? "1" : "0") : aligned ? "3/2" : "1/2");

// Measured particles with these quarks and this spin. Antiparticles have the mass and the life of their particles.
export function measured(quarks, aligned) {
  const [mine, anti] = [key(quarks), key(quarks.map(flip))];
  const fits = (h) => quarks.length > 3 || h.spin === spinOf(quarks, aligned);
  const at = (k) => KNOWN.filter((h) => fits(h) && h.quarks.some((q) => key(q) === k));
  const found = at(mine);
  return found.length ? found : at(anti).map((h) => ({ ...h, anti: true }));
}

// Mass of the bare quarks, as PDG gives it.
export const bare = (quarks) => 1000 * quarks.reduce((sum, q) => sum + PDG.particles[q.toLowerCase()].mass.value, 0);

const HEAVY = "cb";
const sort = (q) => ("ud".includes(q.toLowerCase()) ? "q" : q.toLowerCase());
const weight = "qscb";

// Mass from quarks that carry the weight of their surroundings, plus the pull between their spins: tables I, II, IV, VI, VII and IX of the paper.
// Gives one or two masses, or none where the paper has no formula.
export function predicted(quarks, aligned) {
  if (leftOver(quarks) || quarks.length > 3 || quarks.length < 2 || forbidden(quarks, aligned)) return [];
  const kinds = quarks.map(sort).sort((a, b) => weight.indexOf(a) - weight.indexOf(b));
  const heavy = kinds.filter((k) => HEAVY.includes(k));
  if (quarks.length === 2) {
    // Left out: eta and eta prime, a mixture, and strange quarks next to heavy ones, where the paper finds its own rule too weak.
    if (heavy.length > 1 || (kinds[0] === "s" && (heavy.length || !aligned))) return [];
    const [a, b] = kinds;
    const own = IN_MESONS[a] + IN_MESONS[b];
    const spins = (SPIN.meson / (IN_MESONS[a] * IN_MESONS[b])) * (aligned ? 2 : -6);
    return [{ own, spins, binding: 0 }].map(total);
  }
  if (heavy.length > 1 && (kinds[0] !== "q" || heavy[0] !== heavy[1] || heavy.length > 2)) return [];
  const own = kinds.reduce((sum, k) => sum + IN_BARYONS[k], 0);
  const pairs = [[0, 1], [0, 2], [1, 2]];
  const binding = pairs.reduce((sum, [i, j]) => sum + (BINDING[kinds[i] + kinds[j]] ?? 0), 0);
  const pull = ([i, j]) => {
    const [a, b] = [kinds[i], kinds[j]];
    if (TWIN_SPIN[a + b]) return TWIN_SPIN[a + b];
    return (SPIN.baryon / (IN_BARYONS[a] * IN_BARYONS[b])) * (a === "s" && HEAVY.includes(b) ? SPIN.strangeHeavy : 1);
  };
  const add = (factors) => total({ own, binding, spins: pairs.reduce((sum, pair, i) => sum + factors[i] * pull(pair), 0) });
  if (aligned) return [add([1, 1, 1])];
  if (heavy.length === 2) return [add([-2, -2, 1])];
  // The lighter two have their spins together or against each other. Equal quarks: only together.
  const letters = quarks.map((q) => q.toLowerCase());
  const twins = letters.find((q, i) => letters.indexOf(q) !== i);
  if (twins) return [add(kinds[0] === kinds[1] && sort(twins) === kinds[0] ? [1, -2, -2] : [-2, -2, 1])];
  return [add([-3, 0, 0]), add([1, -2, -2])];
}
const total = (parts) => ({ ...parts, mass: parts.own + parts.binding + parts.spins });
