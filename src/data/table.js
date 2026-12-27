// The 17 tiles of the Standard Model table.
// seen: how a detector knows it was there. refs: where the numbers and that sentence come from, ids in REFERENCES.csv.
const tile = (id, key, title, group, spin, seen, ...refs) => ({ id, key, title, group, spin, seen, refs });

// The limit is on a mean over the three masses (PDG 2026, eq. 14.97); their differences are far smaller than it.
const NEUTRINO = "Leaves nothing. Its presence is worked out from the momentum that is missing. The mass limit was measured with electron antineutrinos. It holds for all three neutrino masses: oscillations show that they differ by far less.";

export const TILES = [
  tile(2, "u", "up", "quark", "1/2", "Never alone. Pull a quark away and the field makes new quarks: you see a jet of hadrons, never the quark.", "pdg-light-quarks", "pdg-qcd", "pdg-generators"),
  tile(4, "c", "charm", "quark", "1/2", "A jet with a D meson in it. D mesons fly a fraction of a millimetre before they decay.", "pdg-c", "pdg-d-life"),
  tile(6, "t", "top", "quark", "1/2", "Decays before it can form a hadron. Made in pairs here: you see two W bosons and two b jets.", "pdg-t", "pdg-top-review"),
  tile(21, "g", "gluon", "force", "1", "Carries colour, so it is never seen alone. It turns into a jet of hadrons.", "pdg-g", "pdg-qcd", "pdg-generators"),
  tile(25, "H", "Higgs", "higgs", "0", "Gone at once. You see only what it leaves: most often two b jets, rarely two photons.", "pdg-h", "pdg-higgs-review"),
  tile(1, "d", "down", "quark", "1/2", "Never alone: you see a jet of hadrons, never the quark.", "pdg-light-quarks", "pdg-qcd", "pdg-generators"),
  tile(3, "s", "strange", "quark", "1/2", "A jet, with a kaon among the first hadrons.", "pdg-light-quarks", "pdg-generators", "pdg-quark-model"),
  tile(5, "b", "bottom", "quark", "1/2", "A jet with a B meson in it. B mesons fly a little before they decay, and experiments look for that gap.", "pdg-b", "pdg-b-review"),
  tile(22, "gamma", "photon", "force", "1", "No charge, so no track. It ends in the electromagnetic calorimeter as a shower.", "pdg-gamma", "cms-pf"),
  tile(11, "e", "electron", "lepton", "1/2", "A bent track that ends in the electromagnetic calorimeter as a shower.", "pdg-e", "cms-pf"),
  tile(13, "mu", "muon", "lepton", "1/2", "At rest it decays into an electron and two neutrinos, as here. A fast one crosses the whole detector first.", "pdg-mu", "cms-pf"),
  tile(15, "tau", "tau", "lepton", "1/2", "Lives long enough to fly a few millimetres at most. You see its products, and some energy is missing.", "pdg-tau"),
  tile(23, "Z", "Z boson", "force", "1", "Gone at once. The cleanest sign is a pair of opposite electrons or muons.", "pdg-z", "cms-wz"),
  tile(12, "nu", "e neutrino", "lepton", "1/2", NEUTRINO, "pdg-nu", "pdg-mixing", "cms-pf"),
  tile(14, "nu", "μ neutrino", "lepton", "1/2", NEUTRINO, "pdg-nu", "pdg-mixing", "cms-pf"),
  tile(16, "nu", "τ neutrino", "lepton", "1/2", NEUTRINO, "pdg-nu", "pdg-mixing", "cms-pf"),
  tile(24, "W", "W boson", "force", "1", "Gone at once. A single electron or muon with missing momentum opposite to it is the sign to look for.", "pdg-w", "cms-wz"),
];
