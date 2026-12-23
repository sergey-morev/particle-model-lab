// One picture for each tile of the table. badge says what kind of picture it is; refs are ids in REFERENCES.csv.
const CALCULATION = "Calculation";
const MODEL = "Calculation from a model";
const DATA = "Real data";
const PAPER = "Plot from a paper";

const atom = (key, text, refs) => ({ kind: "atom", key, badge: CALCULATION, states: ["1s", "2s", "2p", "3d"], text, refs });
const pair = (mass, names, text) => ({ kind: "pair", mass, badge: MODEL, states: names, text, refs: ["cornell"] });
const oscillation = (flavour, reach, text) => ({ kind: "flavours", flavour, reach, badge: CALCULATION, text, refs: ["pdg-mixing"] });
const figure = (file, size, alt, credit, text, refs) => ({ kind: "figure", file, size, alt, credit, badge: PAPER, text, refs });

const proton = (text) => figure("proton-msht20.png", [1119, 949], "Curves of quark and gluon density in the proton against the share x of its momentum",
  "Figure 1 (left) of MSHT 2020", `${text} Across: the share x of the proton's momentum. Up: x times the number of such particles per unit of x. The bands are the uncertainty.`, ["msht20"]);

export const VISUALS = {
  11: atom("e", "The electron of a hydrogen atom. Each dot is one place where it could be found, in a thin slice through the atom. The proton sits in the centre. These clouds belong to an electron in an atom; a free electron has no such shape.", ["schrodinger-1926", "pdg-constants"]),
  13: atom("mu", "A muon in place of the electron of hydrogen: a real atom, made in laboratories. The clouds have the same shapes but are 186 times smaller, because the muon is heavier. Each dot is one place where it could be found, in a thin slice.", ["schrodinger-1926", "muonic-hydrogen"]),
  22: { kind: "slits", badge: CALCULATION, text: "Single photons pass two slits and land one by one. Each leaves one dot; where it lands is chance. The stripes are the probability, and they appear only when many dots add up. Slits 25 μm wide and 100 μm apart, green light, screen 1 m away: our choice.", refs: ["photon-slits"] },
  4: pair(1.84, ["J/ψ", "ψ(2S)"], "A charm quark is never alone, but it can circle its own antiquark. Each dot is one place where the quark could be found, seen from the antiquark in the centre. The force between them comes from a simple model."),
  5: pair(5.18, ["Υ(1S)", "Υ(2S)"], "A bottom quark with its own antiquark. Each dot is one place where the quark could be found, seen from the antiquark in the centre. Heavier than charm, so the pair sits closer. The force between them comes from a simple model."),
  12: oscillation(0, 36000, "Made as an electron neutrino, it is later a mixture: this is the chance to catch it as each kind. In empty space; matter changes the picture."),
  14: oscillation(1, 4000, "Made as a muon neutrino, it soon turns mostly into the tau kind and back. This is the chance to catch it as each kind. In empty space; matter changes the picture."),
  16: oscillation(2, 4000, "Made as a tau neutrino, it soon turns mostly into the muon kind and back. This is the chance to catch it as each kind. In empty space; matter changes the picture."),
  2: proton("No picture of a lone up quark exists. This is the chance to meet one inside the proton. The curve u_V is for the up quarks that make the proton what it is, about twice as many as the down ones, d_V."),
  1: proton("No picture of a lone down quark exists. This is the chance to meet one inside the proton. The curve d_V is for the down quark that makes the proton what it is."),
  3: proton("No picture of a lone strange quark exists. This is the chance to meet one inside the proton. The curve s: strange quarks come and go there in pairs, with small shares of the momentum."),
  21: proton("No picture of a lone gluon exists. This is the chance to meet one inside the proton. The curve g is divided by 10 to fit: at small shares gluons outnumber everything else."),
  6: figure("top-cms-2018.png", [844, 808], "Histogram of top quark mass from CMS with a peak near 172 GeV", "Figure 2 (left) of CMS 2018",
    "The top quark is gone before it can bind to anything, so there is no cloud to draw. It shows up as a peak in the mass of its jets. Dots: data. Colours: simulation.", ["cms-top", "pdg-top-review"]),
  15: figure("tau-belle2-2023.png", [768, 622], "Belle II spectrum that falls steeply near 1777 MeV", "Figure 3 of Belle II 2023",
    "The tau always loses a neutrino, so there is no peak. Belle II computes the smallest mass that fits the pions it does see. The steep edge sits at the mass of the tau.", ["belle2-tau"]),
  24: figure("w-cms-2024.png", [1209, 1180], "CMS transverse mass spectrum of W to muon and neutrino, falling near 80 GeV", "Figure 6 (right) of CMS 2024",
    "W → μν: the neutrino escapes, so only the sideways part of the mass can be measured. The spectrum falls off near the W mass, about 80 GeV. Dots: data. Red: simulated W.", ["cms-w-mass", "pdg-w-review"]),
  25: figure("higgs-cms-2024.png", [868, 816], "CMS four-lepton mass spectrum with peaks near 91 and 125 GeV", "Figure 1 (upper) of CMS 2024",
    "Mass of four electrons or muons together. The red peak near 125 GeV is the Higgs; the peak near 91 GeV is the Z. Dots: data. Colours: simulation.", ["cms-higgs-mass"]),
  23: { kind: "peak", badge: DATA, text: "Mass of 10,000 muon pairs recorded by CMS in 2011, drawn here from the published file. The Z lives too briefly to be drawn as a cloud; this peak is how it is seen.", refs: ["cms-545"], link: ["peak.html#high-muons", "Measure it yourself"] },
};
