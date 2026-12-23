# Particle Model Lab

Pick a particle from the Standard Model table, drop it into a detector and watch it live, decay and leave tracks. A sibling of [Space Model Lab](https://github.com/sergey-morev/space-model-lab-v3).

Two levels so far. **Drop a particle**, for first-year students, is a simulation. **Find the peak** gives you real CMS events, 2000 muon pairs from 2010 and 20,000 muon and electron pairs from 2011, and you dig the J/ψ and the Z out of them yourself. Tap any particle and you also get its picture: a cloud of probability where physics can compute one, otherwise real data or a plot from a paper, always labelled as such. Masses, lifetimes and decay odds are the Particle Data Group's 2026 values, and every drop keeps energy, momentum and charge. Jets and the detector are simplified, and the page says where. What comes next is in the [project brief](docs/PROJECT_BRIEF.md).

## Run

Node.js 22 or newer. Nothing to install.

```sh
node tools/serve.js   # then open http://127.0.0.1:4173/
node --test           # physics and references
```

To rebuild the particle numbers from the PDG database: `pip install pdg==2026.0 && python tools/build_particles.py`.

## Sources and licence

[REFERENCES.csv](REFERENCES.csv) lists every source and how it was checked. Code is under the [MIT licence](LICENSE). `src/data/pdg.js` holds data of the Particle Data Group under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), converted to common units. `data/cms-301` and `data/cms-545` are CERN Open Data records 301 and 545, released by CMS under CC0. Plots in `data/figures` come from papers under CC BY 4.0, cropped and converted to PNG; REFERENCES.csv names each paper. Other data keeps its own licence.
