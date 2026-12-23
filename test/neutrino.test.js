import assert from "node:assert/strict";
import { test } from "node:test";
import { NEUTRINO_HITS } from "../src/data/neutrino.js";
import { earthChance, hits } from "../src/physics/neutrino.js";

test("the Earth is one interaction length thick for a neutrino of about 40 TeV, as IceCube states", () => {
  assert.ok(Math.abs(earthChance(4e4) - (1 - 1 / Math.E)) < 0.04, String(earthChance(4e4)));
});

test("below the table the cross section joins the measured line, 0.677e-38 cm2 per GeV for the charged current", () => {
  const [energy, charged, neutral] = NEUTRINO_HITS[0];
  const measured = 0.677e-38 * energy * (1 + neutral / charged);
  assert.ok(Math.abs(hits(energy) / measured - 1) < 0.1, `${hits(energy)} ${measured}`);
  assert.ok(Math.abs(hits(10) / hits(50) - 0.2) < 1e-12);
});

test("the faster the neutrino, the easier it is caught", () => {
  let last = 0;
  for (let n = 0; n <= 16; n += 0.25) {
    const chance = earthChance(10 ** n);
    assert.ok(chance >= last && chance <= 1, `${10 ** n} GeV: ${chance}`);
    last = chance;
  }
  assert.ok(earthChance(10) < 0.001 && last > 0.999);
  assert.ok(Math.abs(earthChance(6800) - 0.26) < 0.01, String(earthChance(6800)));
});
