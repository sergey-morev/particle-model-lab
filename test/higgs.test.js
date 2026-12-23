import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { FOUR_LEPTON_FILES } from "../src/data/four-leptons.js";
import { PDG } from "../src/data/pdg.js";
import { FIELD, luck, luckAnywhere, parseFourLeptons, play, sigmas } from "../src/physics/higgs.js";
import { measure } from "../src/physics/peak.js";
import { makeRng } from "../src/physics/rng.js";

const events = FOUR_LEPTON_FILES.flatMap((file) => parseFourLeptons(readFileSync(new URL(`../${file}`, import.meta.url), "utf8")).map((e) => ({ ...e, file })));
const masses = events.map((e) => e.mass);
const RANGE = [70, 190];
const close = (a, b, part, what) => assert.ok(Math.abs(a / b - 1) < part, `${what}: ${a}, expected ${b}`);

test("our four-lepton masses agree with the ones CMS wrote, and no event comes twice", () => {
  assert.equal(new Set(events.map((e) => `${e.run} ${e.event}`)).size, 278);
  for (const e of events) {
    assert.ok(Math.abs(e.mass - e.published) < 0.05, `${e.mass} against ${e.published}`);
    assert.ok(e.file.includes(`/${e.kind}_`), e.file);
    assert.equal(e.leptons.reduce((s, l) => s + l.charge, 0), 0);
    assert.ok(e.leptons.every((l) => l.id * l.charge < 0), "a negative lepton has a positive id");
  }
});

test("chance is computed right", () => {
  close(luck(2, 2), 1 / 9, 1e-12, "both inside");
  close(luck(1, 3), 1 - (2 / 3) ** 3, 1e-12, "at least one of three");
  assert.equal(luck(0, 5), 1);
  const rng = makeRng(3);
  let hits = 0;
  for (let i = 0; i < 40000; i++) if (play(18, rng) >= 9) hits++;
  close(hits / 40000, luck(9, 18), 0.05, "played against computed");
  close(sigmas(1.3498980316e-3), 3, 1e-5, "3 sigma");
  close(sigmas(2.8665157e-7), 5, 1e-5, "5 sigma");
  close(sigmas(0.15865525393), 1, 1e-5, "1 sigma");
});

test("the Z shows in four leptons at its PDG mass", () => {
  const z = measure(masses, [85, 97], [70, 190], 2);
  assert.ok(z.clear && Math.abs(z.mass - PDG.particles.Z.mass.value) < 3 * z.massError, JSON.stringify(z));
});

test("the window of the CMS paper holds a bump at the Higgs mass, and it is no discovery", () => {
  const h = measure(masses, [121.5, 130.5], RANGE, 2);
  assert.equal(h.inside, 12);
  assert.ok(h.clear && Math.abs(h.mass - PDG.particles.H.mass.value) < 2 * h.massError, JSON.stringify(h));
  const p = luck(h.inside, h.inside + 2 * h.background);
  assert.ok(sigmas(p) > 2 && sigmas(p) < 4, `${p} ${sigmas(p)}`);
  const anywhere = luckAnywhere(masses.filter((m) => m >= FIELD[0] && m < FIELD[1]).length, 9, p, makeRng(7), 2000);
  assert.ok(anywhere > 2 * p && anywhere < 0.2, `${p} here, ${anywhere} anywhere`);
  console.log(JSON.stringify({ ...h, p, sigma: sigmas(p), anywhere }));
});
