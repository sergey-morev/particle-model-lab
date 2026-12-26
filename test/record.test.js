import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { PDG } from "../src/data/pdg.js";
import { measureWide, parseEvents, select } from "../src/physics/peak.js";
import { changed, distance, toCsv, weigh } from "../src/physics/record.js";

const RANGE = [60, 120];
const read = (file, lepton) => parseEvents(readFileSync(new URL(`../data/cms-545/${file}.csv`, import.meta.url), "utf8"), PDG.particles[lepton].mass.value);
const sets = { muons: read("Zmumu", "mu"), electrons: read("Zee", "e") };
const take = (name, n) => select(sets[name].slice(0, n), { charges: "opposite", alone: true }).map((e) => e.mass);

test("the real events teach what the task asks: counting shrinks with the events, the window does not", () => {
  for (const name of ["muons", "electrons"]) {
    for (const window of [[86, 96], [84, 98]]) {
      const [few, many] = [1000, 10000].map((n) => weigh(take(name, n), window, RANGE));
      const shrinks = few.counting / many.counting;
      assert.ok(shrinks > 2.6 && shrinks < 3.8, `${name} ${window}: ${shrinks}, the root of 10 is 3.2`); // PDG statistics review: variance of a mean is sigma^2/N
      assert.ok(many.shift > 0.6 * few.shift, `${name} ${window}: ${few.shift} to ${many.shift}`);
      assert.ok(many.shift > 3 * many.counting, "the window rules in the end");
      assert.ok(many.mass < PDG.particles.Z.mass.value && many.mass > 90.5, `${many.mass}`);
    }
  }
});

test("a row agrees with the level Find the peak", () => {
  for (const name of ["muons", "electrons"]) {
    for (const window of [[86, 96], [84, 98], [88, 94], [87, 99]]) {
      const masses = take(name, 5000);
      const [row, level] = [weigh(masses, window, RANGE), measureWide(masses, window, RANGE, 1)];
      assert.equal(row.mass, level.mass);
      assert.equal(row.shift, level.windowError);
      assert.ok(Math.abs(Math.hypot(row.counting, row.shift) - level.massError) < 1e-12);
    }
  }
});

test("a window without a peak or without room gives a reason, not a number", () => {
  const masses = take("muons", 1000);
  for (const window of [[80, 100], [60, 70], [70, 74], [104, 108], [81, 101]]) {
    const row = weigh(masses, window, RANGE);
    assert.ok(row.problem && !("mass" in row), String(window));
  }
  assert.ok(weigh([], [86, 96], RANGE).problem);
});

test("the table says what was changed, and the file holds the same rows", () => {
  const a = { lepton: "muons", events: 1000, from: 86, to: 96, mass: 90.934, counting: 0.0881, shift: 0.24 };
  const b = { ...a, events: 10000 };
  const c = { ...a, lepton: "electrons", to: 97, late: true };
  assert.deepEqual([changed(a), changed(b, a), changed(c, b), changed(a, a)], [["first row"], ["events"], ["particles", "events", "window"], ["nothing"]]);
  const lines = toCsv([a, b, c]).trim().split("\n").map((line) => line.split(","));
  assert.deepEqual(lines.map((line) => line.length), [10, 10, 10, 10]);
  assert.equal(lines[3].join(), "3,electrons,1000,86,97,90.934,0.088,0.240,particles + events + window,yes");
  const { off, times } = distance(90.9, 0.1, 91.2);
  assert.ok(Math.abs(off + 0.3) < 1e-9 && Math.abs(times - 3) < 1e-9);
});
