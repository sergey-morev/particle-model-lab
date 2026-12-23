import assert from "node:assert/strict";
import { test } from "node:test";
import { CHANNELS, channelLabel } from "../src/data/channels.js";
import { PDG } from "../src/data/pdg.js";
import { species } from "../src/data/species.js";
import { chooseChannel, drop, meanLife } from "../src/physics/decay.js";
import { boost, leptonDecay, massOf, momentum, phaseSpace, sum } from "../src/physics/kinematics.js";
import { makeRng } from "../src/physics/rng.js";
import { bendRadius, stopFor, trace } from "../src/physics/tracks.js";
import { freeHeight } from "../src/ui/view.js";

const near = (a, b, tolerance, what) => assert.ok(Math.abs(a - b) <= tolerance, `${what}: ${a} is not ${b} within ${tolerance}`);
const DROPS = [1, 2, 3, 4, 5, 6, 11, 12, 13, 14, 15, 16, 21, 22, 23, 24, 25];
const mean = (list) => list.reduce((s, x) => s + x, 0) / list.length;

test("every drop keeps energy, momentum and charge, for particles and antiparticles", () => {
  for (const code of DROPS) for (const id of [code, -code]) {
    const rng = makeRng(1000 + code);
    for (let i = 0; i < 300; i++) {
      const event = drop(id, rng);
      const total = sum(event.tracks.map((t) => t.p));
      event.start.forEach((x, k) => near(total[k], x, 1e-5, `drop ${id} number ${i}, component ${k}`));
      assert.equal(event.tracks.reduce((s, t) => s + species(t.id).charge, 0), event.charge, `charge of ${id}, drop ${i}`);
    }
  }
});

test("every final particle is on its mass shell and is something a detector can meet", () => {
  const seen = new Set();
  for (const id of DROPS) {
    const rng = makeRng(id);
    for (let i = 0; i < 200; i++) for (const t of drop(id, rng).tracks) {
      const { mass, kind } = species(t.id);
      near(t.p[0] ** 2 - momentum(t.p) ** 2, mass ** 2, 1e-4, `mass of ${t.id}`);
      assert.ok(!["quark", "gluon", "unstable"].includes(kind), `${t.id} reached the detector`);
      seen.add(kind);
    }
  }
  assert.equal(seen.size, 6);
});

test("lifetimes follow the exponential law with the PDG mean", () => {
  const rng = makeRng(7);
  const n = 40000;
  const mu = PDG.particles.mu.life.value;
  const lives = Array.from({ length: n }, () => rng.exponential(meanLife(13)));
  near(mean(lives) / mu, 1, 5 / Math.sqrt(n), "mean life of the muon");
  near(lives.filter((t) => t > mu).length / n, Math.exp(-1), 0.012, "share alive after one mean life");
  near(meanLife(23) * PDG.particles.Z.width.value, 6.582119569e-25, 1e-33, "Z lifetime times width is h-bar");
});

test("channels come out as often as PDG says", () => {
  for (const id of [15, 23, 24, 25]) {
    const list = CHANNELS[id];
    const total = list.reduce((s, c) => s + c.p, 0);
    near(total, 1, 0.005, `sum of the channels of ${id}`);
    const n = 40000;
    const rng = makeRng(id);
    const counts = new Map(list.map((c) => [c, 0]));
    for (let i = 0; i < n; i++) { const c = chooseChannel(id, rng); counts.set(c, counts.get(c) + 1); }
    for (const c of list) {
      const p = c.p / total;
      near(counts.get(c), n * p, 5 * Math.sqrt(n * p * (1 - p)), `${id} ${channelLabel(id, c)}`);
    }
  }
});

test("electron from a muon has the V-A spectrum: mean 7/10 of the maximum, not 2/3", () => {
  const m = PDG.particles.mu.mass.value;
  const rng = makeRng(3);
  const share = (make) => mean(Array.from({ length: 40000 }, () => (2 * make()[0][0]) / m));
  near(share(() => leptonDecay(m, 0, rng)), 0.7, 0.005, "V-A");
  near(share(() => phaseSpace(m, [0, 0, 0], rng)), 2 / 3, 0.005, "phase space alone");
});

test("a boost keeps the mass and brings a particle at rest to the frame's velocity", () => {
  const frame = [Math.hypot(5, 3), 1, 2, Math.sqrt(20)];
  const p = boost([2, 0, 0, 0], frame);
  near(massOf(p), 2, 1e-12, "mass");
  near(p[1] / p[0], frame[1] / frame[0], 1e-12, "velocity");
});

test("tracks bend with radius p / 0.3 B, opposite ways for opposite charges", () => {
  near(bendRadius(1.13921134), 1, 1e-6, "1.14 GeV in 3.8 T");
  const p = [1, 1, 0, 0];
  const plus = trace({ at: [0, 0], p, charge: 1 }, 1).points;
  const minus = trace({ at: [0, 0], p, charge: -1 }, 1).points;
  const [x, y] = plus.at(-1);
  near((x * x + y * y) / (2 * Math.abs(y)), bendRadius(1), 1e-3, "radius from the end of the track");
  assert.ok(y < 0 && minus.at(-1)[1] > 0);
  near(trace({ at: [0, 0], p, charge: 0 }, 1).points.at(-1)[1], 0, 1e-12, "neutral goes straight");
  assert.ok(trace({ at: [0, 0], p: [0.05, 0.05, 0, 0], charge: 1 }, 1).curled);
});

test("only muons and neutrinos reach the outside", () => {
  const out = ["electron", "photon", "charged hadron", "neutral hadron", "muon", "neutrino"].filter((k) => stopFor(k, 20).r > 4);
  assert.deepEqual(out, ["muon", "neutrino"]);
});

test("a label between two others at the middle of the picture finds a free place", () => {
  assert.equal(freeHeight([[0, 155], [0, 141]], 0, 155, 150), 127);
  assert.equal(freeHeight([[0, 155], [0, 141]], 0, 141, 150), 169);
  assert.equal(freeHeight([[50, 155]], 0, 155, 150), 155);
});
