# Project brief

Status: eight levels built: dropping particles, finding a peak (J/ψ and Z), finding the Higgs, building a collider, pulling a quark, choosing what collides, reading a track, building hadrons. Three study tasks: weigh the Z, Higgs or chance, three tracks. Public at https://sergey-morev.github.io/particle-model-lab/. Started from an ideas note of 23 Dec 2026.

**Goal.** An interactive particle-physics sandbox on open data from accelerator experiments (CERN, Fermilab, KEK and others). A first-year student opens it and says "so that's how it works"; a PhD student finds a level that is hard. Every level names its paper and its dataset.

## Ladder

| Level | What the student does | Data |
| --- | --- | --- |
| Year 1 | Drops a particle from the Standard Model table and watches it live, decay and leave tracks. Each of the 17 has a picture. Built | PDG 2026 |
| Year 1 | Builds a collider: speed, mass, ring and magnets on sliders, linked by physics or free; sees lengths shrink. Built | Real rings from PDG 2026 |
| Year 1 | Zooms from an atom to the quarks, pulls one until the gluon string breaks, and sees where the energy goes. Built | Lattice QCD papers, PDG 2026 |
| Year 1–2 | Chooses what collides (p p, p p̄, e⁺e⁻, μ⁺μ⁻, e p, Pb Pb, p O) and the energy; sees what each pair gives, and counts the kinds of neutrinos from the Z curve. Built | Published measurements, PDG 2026 |
| Year 1 | Cloud chamber: finds which way a particle flew, its charge, its momentum and its kind, from a bent track across a lead plate. Built | Formulas and tables of PDG 2026; made-up tracks |
| Year 1–2 | Second floor: builds mesons and baryons from quarks. Built | PDG 2026 |
| Year 2–3 | Finds the J/ψ as a peak in real events: cleans them, measures the mass, names the particle. Built | CMS open data, record 301, CC0 |
| Year 2–3 | The same with the Z, in muons and in electrons: a wide peak, and what its width says. Built | CMS open data, record 545, CC0 |
| Year 2–3 | Looks for the Higgs in four leptons: checks the Z first, then asks how often chance alone makes such a bump, here or anywhere. Built | CMS open data, record 5200, CC0 |
| Master's | Counts B⁺ against B⁻ in decays to three hadrons and finds where they differ | LHCb, CERN Open Data record 4900. 1.1 GB of ROOT files: needs a small extract made offline |
| PhD | The 750 GeV bump: finds it, computes its significance, then adds the next year's data | ATLAS and CMS papers are listed; source of the numbers to choose |

Later candidates: the W mass and R(K), as lessons on how a field corrects itself.

## Study tasks

Levels are for play; a study task asks for work that can be handed in and marked.

| Level | What the student hands in | State |
| --- | --- | --- |
| Bachelor | A measurement with predictions made first, one thing changed at a time, a comparison with a published value and a named limit | Weigh the Z, Higgs or chance and Three tracks are built, none tried with a class yet |
| Master's | An analysis that others can rerun, with a budget of uncertainty | Planned |
| PhD | A research design with a question that can fail; a supervisor checks that it is new | Planned |

## v0.1

In: the first level only. Table of 17 particles and their antiparticles, drop by drag or tap, random lifetime, decay by published odds, detector view, tally of your drops against PDG.

Out: event data, cloud chamber, building hadrons, wavefunctions, accounts, analytics.

## Physics choices

- Lifetimes are exponential; short ones come from the measured width.
- Two-body decays are exact. Others fill phase space evenly, except μ and τ → lepton + 2ν, which use the V−A matrix element without polarisation. Resonances inside τ decays (ρ, a₁) are left out.
- H → WW*, ZZ*: one boson is off its mass shell; masses below 12 GeV are left out.
- Jets: a toy after Field and Feynman (1978). D and B decays: a kaon and pions. Pictures, not predictions.
- Higgs decays that nobody has measured one by one (12%) are drawn as two gluons and labelled so.
- Peak level: background from two strips beside the window, with a correction for its slope; checked on made-up peaks. The uncertainty covers counting only.
- The CMS file marks each pair GG or GT. We take GT to mean that the first muon is the global one; the momenta agree with that, the record does not say it.
- Z: the peak is wide, so the answer depends on the window (about 0.2 GeV per 1 GeV of shift, against 0.03 GeV from counting). That change is added to the uncertainty. No curve is fitted. The line drawn after naming the Z is a plain Breit–Wigner of PDG width at the reader's own mass, without detector blur.
- Z: we take `iso` in record 545 to be in GeV, like the electron columns; the record gives no unit.
- Neutrino in the collider: it starts with the energy of the particle, by our choice. The chance to hit something in the Earth uses a published prediction (CC and NC) with 1.1e10 g/cm² through the centre. Below 10 GeV only an upper limit is shown.
- Higgs: the chance is exact for events thrown evenly into the window and two strips as wide, so the error of the background is counted in. In the window of the CMS paper (121.5 to 130.5 GeV) our 278 events give 2.7 sigma, not 5; anywhere from 104 to 166 GeV chance does as well in about 5% of plays. The page says so. The second test repeats the search over 104 to 166 GeV on evenly spread events.
- Pull a quark: a string with 0.89 GeV per fm, three of them meeting at 120°, so the stored energy is exactly tension times the extra distance. It breaks at 1.224 fm, a lattice result for two heavy quarks that we borrow. The start, one proton radius, is our choice, and so the 341 MeV at the break depends on it. The short-range attraction is left out. Atoms other than hydrogen follow the rules of Slater.
- Smash particles: energies follow from charge per nucleon at the same magnets. The Z curve leaves out photons. Track counts are averages (|η| < 0.5; whole event for e⁺e⁻); the count for p O is our estimate, the pictures for e p, top pairs and muons are sketches. The muon ring is the 10 TeV design of 2024, not a machine; only decay removes muons.
- Study task, weigh the Z: its own page on the data and the measurement of Find the peak. Predictions are fixed by the first row, the published value opens only after the student commits to a row and an uncertainty, later rows carry a star. The sheet stays in the browser and is handed in as a print or PDF. No accounts, no answer key on the page. Marking and time are a proposal, not tried with a class.
- Study task, Higgs or chance: the four-lepton events of Find the Higgs from 104 to 166 GeV. The events stay hidden until the student fixes a window. Then the student hunts for the best bump in the real events and in at least three made-up sets with no particle, and commits to a row and a claim before the published result opens. Each row holds two chances: in this window, and anywhere for a window of this width. A sheet that was emptied remembers that the events were seen. What the tasks share (keeping, print, CSV, fresh start) is in `src/ui/sheet.js`.
- Study task, three tracks: the calculation of Read a track without its hints. Each sheet gets three tracks of its own, one of them light and one a proton, each in another field. The student gives two circles for each half, the tightest and the widest that fit; the space between them is the uncertainty. "Cannot tell" is an answer: a proton bends only about a tenth more after the lead, and by eye that is often not to be seen. The answers open when all three tracks are in the table, and then the table is closed.
- Build a hadron: colour is counted, not simulated: a bag is allowed if quarks minus antiquarks divide by three. The list holds the lowest hadrons with a mass in PDG 2026; the script compares charge and spin of each with the database. Model masses follow arXiv:1408.5877 and are shown only where the paper has a formula; a test compares them with its tables.
- Read a track: drops follow the restricted energy loss in air (hits below 0.05 MeV), tested against the PDG tables for muons. Lead takes energy by ionization; e⁺ and e⁻ also radiate photon by photon with the high-energy spectrum (PDG eq. 34.29), which we use down to a few MeV. Chamber size, field, momenta and shares of the kinds are our choice, made so that every track can be read: by drops and bend alone the kind comes out right in at least 95% of tracks (a test). Nuclear collisions, muon decay and photon showers are left out.
- Collider: lengths shrink by γ along the motion only, so for the ring it is the way around, not the diameter. The diameter shrinks for a straight flight through. Linked sliders keep the particle on the ring: it goes as fast as magnets and radiation allow. A loss of 4% per turn is where we say a ring fails; LEP lost about 3%. Rings larger than the Earth are thought experiments.
- The detector has the rough sizes and field of CMS. No energy loss, no endcaps.

## Pictures of particles

A cloud of probability is drawn only where one can be computed. A free particle has no such shape.

| Particles | Picture | Label |
| --- | --- | --- |
| e, μ | The particle in a hydrogen atom; for the muon, 186 times smaller | Calculation |
| γ | Two slits, photon by photon | Calculation |
| ν | Chance to be caught as each flavour, in vacuum | Calculation |
| c, b | The quark around its own antiquark, Cornell potential, no spin | Calculation from a model |
| u, d, s, g | Densities in the proton, HERAPDF2.0 formula at Q² = 1.9 GeV² | Calculation from a model |
| t | Chance to be still there, against the time hadrons need to form | Calculation |
| τ | Rate of τ pairs near threshold, lowest order | Calculation |
| W | Transverse mass of a muon and the missing momentum, CMS record 545 | Real data |
| H | Four-lepton mass, CMS record 5200 | Real data |
| Z | Mass of 10,000 muon pairs, CMS record 545 | Real data |

Every picture is drawn by this code from data or a formula; figures are never copied from papers. The label and the sources sit on the picture. The neutrino numbers come from one global fit with normal mass ordering (PDG table 14.7).

## References

`REFERENCES.csv` is the one list. `in use`: we read what it is used for. `original`: the first paper, named for credit, not read by us; no number may rest on it. `planned`: not on the page yet. Every row names its licence. The page takes its links from there; tests fail if a tile, a picture or an outside link on a page has no source in it.

## Code

No dependencies and no build step. `src/physics` and `src/data` never touch the page, so `node --test` runs them. `src/ui` draws; `canvas.js` and `parts.js` there hold what every drawing and every page shares. `src/data/pdg.js` and `src/data/w.js` are generated.

Each level is a page of its own with one file in `src` (`peak.html` and `src/peak.js`). Levels never import each other; what two of them need goes to `src/ui`, `src/physics` or `src/data`. A test checks these rules. `tools/check_pages.js` finds the pages by itself, opens each on a desktop and a phone screen, presses every button and moves every slider. It runs on every pull request and is the only check that needs a package. It does not judge how a page looks. A new level is a new page, a new file, its physics with tests, its sources, one line in the menus, one in the guide How to play (`index.html`) and one in README.

## Decided (23 Dec 2026)

- The repository is public, and GitHub Pages serves the page from `main`.
- The Higgs level uses the four-lepton events of CMS record 5200, not two photons.
- The page is light by default, with a dark switch.

## Open question

- The first level already draws computed clouds of probability. Should quantum mechanics get a level of its own?
