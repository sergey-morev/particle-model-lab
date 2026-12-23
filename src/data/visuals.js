// One picture for each tile of the table. badge says what kind of picture it is; refs are ids in REFERENCES.csv.
const CALCULATION = "Calculation";
const MODEL = "Calculation from a model";
const DATA = "Real data";
const atom = (key, text, refs) => ({ kind: "atom", key, badge: CALCULATION, states: ["1s", "2s", "2p", "3d"], text, refs });
const pair = (mass, names, text) => ({ kind: "pair", mass, badge: MODEL, states: names, text, refs: ["cornell"] });
const oscillation = (flavour, reach, text) => ({ kind: "flavours", flavour, reach, badge: CALCULATION, text, refs: ["pdg-mixing"] });
const curve = (badge, plot, text, refs) => ({ kind: "curve", badge, plot, text, refs });

const proton = (name, text, extra = "") => curve(MODEL, { proton: name },
  `No picture of a lone ${text} exists. This is the chance to meet one inside the proton, for each share x of the proton's momentum. We drew it from a formula fitted to electron-proton collisions at HERA. Up: x times the number of such particles per unit of x.${extra}`, ["herapdf"]);

export const VISUALS = {
  11: atom("e", "The electron of a hydrogen atom. Each dot is one place where it could be found, in a thin slice through the atom. The proton sits in the centre. These clouds belong to an electron in an atom; a free electron has no such shape.", ["hydrogen-solution", "pdg-constants"]),
  13: atom("mu", "A muon in place of the electron of hydrogen: a real atom, made in laboratories. The clouds have the same shapes but are 186 times smaller, because the muon is heavier. Each dot is one place where it could be found, in a thin slice.", ["hydrogen-solution", "muonic-hydrogen"]),
  22: { kind: "slits", badge: CALCULATION, text: "Single photons pass two slits and land one by one. Each leaves one dot; where it lands is chance. The stripes are the probability, and they appear only when many dots add up. Slits 25 μm wide and 100 μm apart, green light, screen 1 m away: our choice.", refs: ["photon-slits"] },
  4: pair(1.84, ["J/ψ", "ψ(2S)"], "A charm quark is never alone, but it can circle its own antiquark. Each dot is one place where the quark could be found, seen from the antiquark in the centre. The force between them comes from a simple model."),
  5: pair(5.18, ["Υ(1S)", "Υ(2S)"], "A bottom quark with its own antiquark. Each dot is one place where the quark could be found, seen from the antiquark in the centre. Heavier than charm, so the pair sits closer. The force between them comes from a simple model."),
  12: oscillation(0, 36000, "Made as an electron neutrino, it is later a mixture: this is the chance to catch it as each kind. In empty space; matter changes the picture."),
  14: oscillation(1, 4000, "Made as a muon neutrino, it soon turns mostly into the tau kind and back. This is the chance to catch it as each kind. In empty space; matter changes the picture."),
  16: oscillation(2, 4000, "Made as a tau neutrino, it soon turns mostly into the muon kind and back. This is the chance to catch it as each kind. In empty space; matter changes the picture."),
  2: proton("u", "up quark"),
  1: proton("d", "down quark"),
  3: proton("s", "strange quark"),
  21: proton("g", "gluon", " Below x of about 0.0003 the fitted formula drops under zero; it says nothing about gluons there."),
  6: curve(CALCULATION, { alive: "t" }, "The chance that a top quark is still there after a given time. Binding into a hadron takes about 3 × 10⁻²⁴ s (our rough estimate, ħ divided by 0.2 GeV). By then almost every top quark is gone, so there is no cloud to draw.", ["pdg-t", "pdg-top-review"]),
  15: curve(CALCULATION, { threshold: "tau" }, "How often colliding electrons and positrons make a pair of taus. Below twice the tau mass it never happens; right above, it switches on. Experiments weigh the tau by finding that point. Simplest formula, without fine corrections.", ["pdg-cross-sections", "bes-tau"]),
  24: { kind: "peak", source: "w", badge: DATA, label: "Transverse mass, GeV", text: "W → μν in CMS data from 2011. The neutrino escapes, so only the sideways part of the mass can be measured. The counts drop steeply near the W mass, about 80 GeV. The left side also holds other events with a muon; they are not removed.", refs: ["cms-545", "pdg-w-review"] },
  25: { kind: "peak", source: "higgs", badge: DATA, label: "Mass of the four leptons, GeV", text: "Four electrons or muons together, CMS data from 2011 and 2012. Near 91 GeV: the Z. The small group near 125 GeV is where the Higgs shows up, but these few events alone do not prove it. Above 180 GeV: pairs of Z.", refs: ["cms-5200", "cms-higgs"], link: ["higgs.html", "Look for it yourself"] },
  23: { kind: "peak", source: "z", badge: DATA, label: "Mass of the muon pair, GeV", text: "Mass of 10,000 muon pairs recorded by CMS in 2011, drawn here from the published file. The Z lives too briefly to be drawn as a cloud; this peak is how it is seen.", refs: ["cms-545"], link: ["peak.html#high-muons", "Measure it yourself"] },
};
