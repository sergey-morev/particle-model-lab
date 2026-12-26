// Masses quarks seem to have inside hadrons, and the pulls between them, in MeV. Numbers of M. Karliner and J.L. Rosner, arXiv:1408.5877.
// q stands for u and d. In baryons and in mesons the same quark counts with a different mass.
export const IN_BARYONS = { q: 363, s: 538, c: 1710.5, b: 5043.5 };
export const IN_MESONS = { q: 310, s: 483, c: 1663.3, b: 5003.8 };
export const SPIN = { baryon: 50 * 363 ** 2, meson: 80 * 310 ** 2, strangeHeavy: 70.7 / 43 }; // MeV^3, and how much stronger a strange quark feels a heavy one
export const BINDING = { sc: -35, sb: -41.8, cc: -129, bb: -281.4 };
export const TWIN_SPIN = { cc: 14.2, bb: 7.8 }; // two heavy quarks of one kind

// The two hadrons with more than three quarks that the page knows. PDG gives the first by its distance from D0 + D*+, in GeV.
export const TETRAQUARK = { sign: "Tcc(3875)⁺", word: "tetraquark", quarks: ["ccUD"], below: 0.00036, spin: "?" };

export const MOST = 5; // quarks in the bag

// Things to build. `fits` looks at a hadron the reader has built: its signs, its charge in thirds, its quarks.
const named = (...signs) => ({ found }) => found.some((h) => signs.includes(h.sign));
export const TASKS = [
  { name: "Proton", ask: "Charge +1, spin ½, only u and d quarks.", fits: named("p") },
  { name: "Neutron", ask: "Like the proton, but without charge.", fits: named("n") },
  { name: "Pion", ask: "The lightest hadron with a charge.", fits: named("π⁺") },
  { name: "Charge +2", ask: "Any hadron with charge +2. An atom of helium without electrons has that much.", fits: ({ found, charge }) => found.length > 0 && charge === 6 },
  { name: "No u, no d", ask: "Any hadron without a single u or d quark.", fits: ({ found, quarks }) => found.length > 0 && !/[ud]/i.test(quarks.join("")) },
  { name: "J/ψ", ask: "Neutral, spin 1, made of charm. You can find it in real data in Find the peak.", fits: named("J/ψ") },
  { name: "Omega", ask: "Three strange quarks. Which spin is possible?", fits: named("Ω⁻") },
  { name: "Five quarks", ask: "A particle with the quarks of a proton and of a J/ψ.", fits: ({ found, quarks }) => found.length > 0 && quarks.length === 5 },
];
