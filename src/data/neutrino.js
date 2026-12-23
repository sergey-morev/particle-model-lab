// How often a neutrino hits a nucleon: energy in GeV, then the charged and the neutral current in picobarn.
// Prediction of Cooper-Sarkar, Mertsch and Sarkar, arXiv:1106.3723, table I (neutrinos, not antineutrinos).
export const NEUTRINO_HITS = [
  [50, 0.32, 0.10], [100, 0.65, 0.20], [200, 1.3, 0.41], [500, 3.2, 1.0], [1e3, 6.2, 2.0], [2e3, 12, 3.8], [5e3, 27, 8.6],
  [1e4, 47, 15], [2e4, 77, 26], [5e4, 140, 49], [1e5, 210, 75], [2e5, 310, 110], [5e5, 490, 180], [1e6, 690, 260],
  [2e6, 950, 360], [5e6, 1400, 540], [1e7, 1900, 730],
];
export const EARTH_COLUMN = 1.1e10; // g/cm2 straight through the centre, arXiv:hep-ph/9512364
