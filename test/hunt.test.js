import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { FOUR_LEPTON_FILES } from "../src/data/four-leptons.js";
import { FIELD, luck, sigmas } from "../src/physics/higgs.js";
import { WIDTHS, anywhere, madeUp, missing, toCsv, tryWindow } from "../src/physics/hunt.js";
import { fourLeptonMasses } from "../src/physics/peak.js";

const real = FOUR_LEPTON_FILES.flatMap((file) => fourLeptonMasses(readFileSync(new URL(`../${file}`, import.meta.url), "utf8"))).filter((m) => m >= FIELD[0] && m < FIELD[1]);
const cms = [121.5, 130.5];

test("a try counts what is there, and says why it cannot", () => {
  const row = tryWindow([110, 112, 121.5, 125, 130.4, 130.5, 139.4, 139.5], cms);
  assert.deepEqual([row.inside, row.sides], [3, 2]); // 121.5 counts, 130.5 belongs to the strip
  assert.ok(Math.abs(row.luck - (10 * 4 + 5 * 2 + 1) / 243) < 1e-12); // 3, 4 or 5 of 5, each with a chance of 1/3
  assert.equal(tryWindow([115, 116, 117, 135], cms).sigma, 0);
  for (const window of [[120, 123], [110, 130], [104, 110], [160, 166]]) assert.ok(tryWindow(real, window).problem, String(window));
});

test("the real bump in the window of CMS is a hint, and less than that anywhere", () => {
  const row = tryWindow(real, cms);
  assert.deepEqual([row.inside, row.sides, row.sigma.toFixed(1)], [12, 6, "2.7"]);
  const p = anywhere(real, cms, row.luck);
  assert.ok(p > 5 * row.luck && p < 0.1, String(p));
  assert.equal(anywhere(real, cms, row.luck), p, "the same window gets the same answer");
});

test("made-up events are even, and the same seed gives the same ones", () => {
  assert.deepEqual(madeUp(41, 7), madeUp(41, 7));
  assert.notDeepEqual(madeUp(41, 7), madeUp(41, 8));
  const many = madeUp(60000, 3);
  assert.ok(many.every((m) => m >= FIELD[0] && m < FIELD[1]));
  for (let i = 0; i < 10; i++) assert.ok(Math.abs(many.filter((m) => Math.floor((m - 104) / 6.2) === i).length - 6000) < 370, `part ${i}`); // five standard deviations
});

test("the hunt in events without a particle fools as often as the teacher is told", () => {
  const known = new Map();
  const chance = (inside, all) => known.get(inside * 1000 + all) ?? known.set(inside * 1000 + all, luck(inside, all)).get(inside * 1000 + all);
  const best = [];
  for (let seed = 1; seed <= 1500; seed++) {
    const masses = madeUp(real.length, seed);
    const count = (a, b) => masses.reduce((n, m) => n + (m >= a && m < b), 0);
    let least = 1;
    for (let w = WIDTHS[0]; w <= WIDTHS[1]; w++) {
      for (let a = FIELD[0] + w; a + 2 * w <= FIELD[1]; a++) {
        const inside = count(a, a + w);
        const all = count(a - w, a + 2 * w);
        if (inside * 3 > all) least = Math.min(least, chance(inside, all));
      }
    }
    best.push(least);
  }
  best.sort((a, b) => a - b);
  const median = sigmas(best[750]);
  const better = best.filter((p) => p <= tryWindow(real, cms).luck).length / 1500;
  assert.ok(Math.abs(median - 2.2) < 0.1, `half above ${median} sigma`);
  assert.ok(better > 0.2 && better < 0.3, `${better} beat the real one`);
});

test("the page knows what is still to write, and the file holds the table", () => {
  const row = { set: 0, from: 121.5, to: 130.5, when: "before", inside: 12, sides: 6, luck: 0.00392, sigma: 2.66, anywhere: 0.049 };
  assert.deepEqual(missing([row]), ["one more window on the real events", "3 more sets without a Higgs"]);
  const none = (set) => ({ ...row, set, when: "after" });
  assert.deepEqual(missing([row, { ...row, when: "after" }, none(1), none(1), none(2)]), ["1 more set without a Higgs"]);
  assert.deepEqual(missing([row, { ...row, when: "after" }, none(1), none(2), none(4)]), []);
  const lines = toCsv([row, { ...none(2), late: true }]).trim().split("\n");
  assert.equal(lines[1], "1,CMS,121.5,130.5,before,12,6,0.00392,2.66,0.049,no");
  assert.equal(lines[2], "2,made up 2,121.5,130.5,after,12,6,0.00392,2.66,0.049,yes");
  assert.equal(lines[0].split(",").length, 11);
});
