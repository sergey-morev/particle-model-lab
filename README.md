# Particle Model Lab

Pick a particle from the Standard Model table, drop it into a detector and watch it live, decay and leave tracks. A sibling of [Space Model Lab](https://github.com/sergey-morev/space-model-lab-v3).

Eight levels so far. **Drop a particle**, for first-year students, is a simulation. **Find the peak** gives you real CMS events, 2000 muon pairs from 2010 and 20,000 muon and electron pairs from 2011, and you dig the J/ψ and the Z out of them yourself. **Find the Higgs** gives you 278 real four-lepton events and asks whether chance could have made the bump. **Build a collider** puts speed, mass, ring size and magnets on sliders, linked by physics or free, from a ring of 10 cm to one as wide as Andromeda, and shows how lengths shrink for the particle. **Pull a quark** zooms from an atom to the quarks in its nucleus and lets you stretch the gluon string until it breaks and new particles are born. **Smash particles** lets you choose what collides: protons, protons with antiprotons, electrons with positrons, muons, electrons with protons, lead, or protons with oxygen, and shows what each pair is good for. **Read a track** puts one unknown particle through a cloud chamber with a lead plate: from the bend and the drops you find which way it flew, its charge and what it was, the way the positron was found. **Build a hadron** lets you put quarks in a bag: colour decides which can stay together, the page names the measured particle, and three bars show how little of its mass the quarks bring. There is also a first study task, **Weigh the Z**: predict, measure in the CMS events, commit to an uncertainty, and only then see the published mass. In the first level, tap any particle and you also get its picture: a cloud of probability where physics can compute one, otherwise a plot of real data or of a published formula, labelled as such. All pictures are drawn here, none is copied from a paper. Masses, lifetimes and decay odds are the Particle Data Group's 2026 values, and every drop keeps energy, momentum and charge. Jets and the detector are simplified, and the page says where. What comes next is in the [project brief](docs/PROJECT_BRIEF.md).

## Run

Node.js 22 or newer. Nothing to install.

```sh
node tools/serve.js   # then open http://127.0.0.1:4173/
node --test           # physics and references
node --test tools/check_pages.js   # opens every page in Chrome and plays three of them like a student; needs playwright-core
```

To rebuild the particle numbers from the PDG database: `pip install pdg==2026.0 && python tools/build_particles.py`.

## Sources and licence

[REFERENCES.csv](REFERENCES.csv) lists every source and how it was checked. Code is under the [MIT licence](LICENSE). `src/data/pdg.js` and `src/data/hadrons.js` hold data of the Particle Data Group under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), converted to common units. `data/cms-301`, `data/cms-545` and `data/cms-5200` are CERN Open Data records 301, 545 and 5200, released by CMS under CC0. Other data keeps its own licence.
