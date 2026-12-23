import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { PAIRS, Z } from "../src/data/beams.js";
import { parseReferences } from "../src/data/references.js";
import { charged, collide, collision, detail, fromSpace, makesW, muonTurns, nearZ, perTopPair, taking, zRate } from "../src/physics/beams.js";
import { makeRng } from "../src/physics/rng.js";

const close = (a, b, part, what) => assert.ok(Math.abs(a / b - 1) < part, `${what}: ${a}, expected ${b}`);

test("beams meet with the energies the machines report", () => {
  close(collision("pp", 1), 13600, 1e-9, "LHC");
  close(collision("ee", 1), 209, 1e-9, "LEP");
  close(collision("ep", 1), 318, 0.002, "HERA, arXiv:1506.06042");
  close(collision("PbPb", 1), 5360, 0.001, "lead: only the charge of the nucleus was put in");
  close(collision("pO", 1), 9620, 0.001, "oxygen, arXiv:2604.05512");
  close(fromSpace(collision("pO", 1)), 49e6, 0.01, "as a cosmic ray, GeV, arXiv:2604.05512");
});

test("the Z curve gives the measured peak and tells the kinds of neutrinos apart", () => {
  close(zRate(Z.mass), 41.54, 0.002, "peak in nb, hep-ex/0509008");
  assert.ok(zRate(Z.mass, 2) > 1.1 * zRate(Z.mass, 3) && zRate(Z.mass, 3) > 1.1 * zRate(Z.mass, 4));
  close(zRate(Z.mass + Z.width / 2), zRate(Z.mass) / 2, 0.03, "half height half a width away");
  assert.ok(nearZ(91.2) && !nearZ(70) && !nearZ(165) && makesW(165) && !makesW(160));
});

test("numbers of particles match the measurements", () => {
  close(charged("PbPb", 5020), 1943, 1e-9, "lead at 5.02 TeV");
  close(charged("PbPb", 5360), 15 * 135, 0.05, "lead at 5.36 TeV, about 15 times oxygen on oxygen, arXiv:2606.02285");
  close(charged("PbPb", 5020) / charged("PbPb", 2760), 1.2, 0.01, "growth in lead");
  close(charged("pp", 5020) / charged("pp", 2760), 1.13, 0.01, "growth for protons");
  close(charged("ee", 91.2), 20.3, 0.001, "at the Z");
  for (const e of [63, 91, 120, 209]) assert.ok(charged("ee", e) > 12 && charged("ee", e) < 30, String(e));
  assert.ok(taking.PbPb > 380 && taking.PbPb < 390 && taking.pO > 3 && taking.pO < 5);
  close(detail(318), 6.2e-19, 0.01, "detail at HERA, m");
});

test("collisions have the tracks they promise, and one Z in five leaves none", () => {
  const rng = makeRng(5);
  for (const id of Object.keys(PAIRS)) {
    const { tracks } = collide(id, 1, rng);
    if (charged(id, 1000)) assert.equal(tracks.length, Math.round(charged(id, collision(id, 1))), id);
    for (const t of tracks) assert.ok(t.pt > 0 && Number.isFinite(t.angle) && Math.abs(t.charge) === 1, id);
  }
  const kinds = Array.from({ length: 6000 }, () => collide("ee", Z.mass / 209, rng).kind);
  const part = (kind) => kinds.filter((k) => k === kind).length / kinds.length;
  close(part("nothing"), 0.499 / (1.7444 + 0.499 + 2 * 0.083985), 0.08, "invisible");
  assert.ok(part("jets") > 0.68 && part("muons") > 0.02);
});

test("muons last as long as the design says, and top pairs are as rare as measured", () => {
  close(muonTurns(1) / 2, 1558, 0.002, "two beams melt, so collisions fade twice as fast; arXiv:2407.12450, table 1.1");
  close(perTopPair, 8.2e9, 0.01, "collisions per top pair at 1.96 TeV");
  close(collision("ppbar", 1), 1960, 1e-9, "Tevatron");
  const { kind, tracks } = collide("ppbar", 1, makeRng(2), true);
  assert.ok(kind.startsWith("top-") && tracks.filter((t) => t.type === "b").length === 12);
  assert.equal(tracks.filter((t) => ["electron", "muon"].includes(t.type)).length, 1);
});

test("every pair names sources that are in the list", () => {
  const known = parseReferences(readFileSync(new URL("../REFERENCES.csv", import.meta.url), "utf8"));
  for (const { refs, name } of Object.values(PAIRS)) for (const id of refs) assert.equal(known.get(id)?.status, "in use", `${name}: ${id}`);
});
