# Particle Model Lab

Pick a particle from the Standard Model table, drop it into a detector and watch it live, decay and leave tracks. A sibling of [Space Model Lab](https://github.com/sergey-morev/space-model-lab-v3).

v0.1 has the first level, for first-year students. Masses, lifetimes and decay odds are the Particle Data Group's 2026 values, and every drop keeps energy, momentum and charge. Jets and the detector are simplified, and the page says where. Levels on real collider data come next: see the [project brief](docs/PROJECT_BRIEF.md).

## Run

Node.js 22 or newer. Nothing to install.

```sh
node tools/serve.js   # then open http://127.0.0.1:4173/
node --test           # physics and references
```

To rebuild the particle numbers from the PDG database: `pip install pdg==2026.0 && python tools/build_particles.py`.

## Sources and licence

[REFERENCES.csv](REFERENCES.csv) lists every source and how it was checked. Code is under the [MIT licence](LICENSE). `src/data/pdg.js` holds data of the Particle Data Group under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), converted to common units; other data keeps its own licence.
