# Particle Model Lab

A particle physics sandbox in the browser. Pick a particle from the Standard Model table, drop it into a detector and watch it live, decay and leave tracks. Then build a collider, pull a quark, or look for the Higgs in real collisions.

**Open the lab: https://sergey-morev.github.io/particle-model-lab/**

New here? [How to play](https://sergey-morev.github.io/particle-model-lab/?how) opens a short guide on the page. There is nothing to install and no account.

## Levels

| Level | What you do | Built on |
| --- | --- | --- |
| [Drop a particle](https://sergey-morev.github.io/particle-model-lab/) | Drop any of the 17 particles into a detector and watch it live, decay and leave tracks | Simulation, PDG 2026 |
| [Build a collider](https://sergey-morev.github.io/particle-model-lab/collider.html) | Set speed, mass, ring and magnets, from a ring of 10 cm to one as wide as Andromeda, and see lengths shrink | Calculation, real rings |
| [Pull a quark](https://sergey-morev.github.io/particle-model-lab/quarks.html) | Zoom from an atom to the quarks and stretch the gluon string until it breaks | Model, lattice QCD papers |
| [Smash particles](https://sergey-morev.github.io/particle-model-lab/beams.html) | Choose what collides, from protons to lead and muons, and see what each pair is good for | Published measurements |
| [Read a track](https://sergey-morev.github.io/particle-model-lab/chamber.html) | Find the direction, charge and kind of an unknown particle in a cloud chamber, the way the positron was found | Simulation |
| [Build a hadron](https://sergey-morev.github.io/particle-model-lab/hadrons.html) | Put quarks in a bag, see which can stay together and how little of the mass they bring | PDG 2026 and a mass model |
| [Find the peak](https://sergey-morev.github.io/particle-model-lab/peak.html) | Dig the J/ψ and the Z out of 22,000 lepton pairs | Real CMS events, 2010 and 2011 |
| [Find the Higgs](https://sergey-morev.github.io/particle-model-lab/higgs.html) | Look for a bump in 278 four-lepton events and ask whether chance could have made it | Real CMS events, 2011 and 2012 |

Three study tasks can be handed in, all for a bachelor class. None has been tried with a class yet.

- [Weigh the Z](https://sergey-morev.github.io/particle-model-lab/task-z.html): predict, measure in the CMS events, commit to an uncertainty, and only then see the published mass.
- [Higgs or chance](https://sergey-morev.github.io/particle-model-lab/task-higgs.html): fix a window before you look, then hunt for bumps in events that hold no particle, and decide what you may claim.
- [Three tracks](https://sergey-morev.github.io/particle-model-lab/task-track.html): measure three unknown tracks in a cloud chamber, name the particles without hints, and say what you cannot tell.

Masses, lifetimes and decay odds are the Particle Data Group's 2026 values, and every drop keeps energy, momentum and charge. Jets and the detector are simplified, and the page says where. All pictures are drawn here from data or formulas; none is copied from a paper. What comes next is in the [project brief](docs/PROJECT_BRIEF.md). A sibling of [Space Model Lab](https://github.com/sergey-morev/space-model-lab-v3).

## Run it yourself

Node.js 22 or newer. Nothing to install.

```sh
node tools/serve.js   # then open http://127.0.0.1:4173/
node --test           # physics and references
node --test tools/check_pages.js   # opens every page in Chrome and plays some of them like a student; needs playwright-core
```

To rebuild the particle numbers from the PDG database: `pip install pdg==2026.0 && python tools/build_particles.py`.

## Sources and licence

[REFERENCES.csv](REFERENCES.csv) lists every source and how it was checked. Code is under the [MIT licence](LICENSE). `src/data/pdg.js` and `src/data/hadrons.js` hold data of the Particle Data Group under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), converted to common units. `data/cms-301`, `data/cms-545` and `data/cms-5200` are CERN Open Data records 301, 545 and 5200, released by CMS under CC0. Other data keeps its own licence.
