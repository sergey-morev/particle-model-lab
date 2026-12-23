import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { PDG } from "../src/data/pdg.js";
import { histogram, measure, parseEvents, select } from "../src/physics/peak.js";
import { makeRng } from "../src/physics/rng.js";

const raw = readFileSync(new URL("../data/cms-301/dimuon-Jpsi.csv", import.meta.url));
const events = parseEvents(raw.toString());
const masses = (cuts) => select(events, cuts).map((e) => e.mass);
const RANGE = [2, 5];

test("the event file is the one CERN published", () => {
  let [a, b] = [1, 0];
  for (const byte of raw) { a = (a + byte) % 65521; b = (b + a) % 65521; }
  assert.equal((b * 65536 + a).toString(16), "a5149946"); // adler32 in the record
  assert.equal(events.length, 2000);
});

test("our pair masses agree with the ones CMS wrote in the file", () => {
  for (const e of events) assert.ok(Math.abs(e.mass - e.published) < 0.003, `${e.mass} against ${e.published}`);
});

test("cuts split the events and the histogram loses none", () => {
  assert.equal(select(events, { charges: "opposite" }).length, 1496);
  assert.equal(select(events, { charges: "same" }).length, 504);
  assert.equal(select(events, { global: true }).length, 119);
  for (const width of [0.02, 0.05, 0.1]) assert.equal(histogram(masses(), RANGE, width).reduce((s, n) => s + n), 2000);
  assert.deepEqual(histogram([2, 2.05, 2.1, 4.999], RANGE, 0.05).flatMap((n, i) => (n ? [i] : [])), [0, 1, 2, 59]);
});

test("the J/psi is there, at the PDG mass, and not in same-charge pairs", () => {
  for (const cuts of [{ charges: "opposite" }, { charges: "opposite", global: true }]) {
    const found = measure(masses(cuts), [2.95, 3.25], RANGE);
    assert.ok(found.clear && found.signal > 5 * found.error, JSON.stringify(found));
    assert.ok(Math.abs(found.mass - PDG.particles["J/psi"].mass.value) < 3 * found.massError, JSON.stringify(found));
  }
  assert.equal(measure(masses({ charges: "same" }), [2.95, 3.25], RANGE).clear, false);
});

test("the measurement is right on average on made-up peaks, and its uncertainties are honest", () => {
  const rng = makeRng(5);
  const pulls = { signal: [], mass: [] };
  for (let i = 0; i < 1500; i++) {
    const made = [];
    for (let k = 0; k < 900; k++) made.push(2 + 3 * (1 - Math.sqrt(1 - rng()))); // falls evenly to zero at 5 GeV
    // The number of peak events varies from one try to the next, as counts do.
    for (let t = rng.exponential(1); t < 150; t += rng.exponential(1)) made.push(3.1 + 0.03 * rng.gauss());
    const m = measure(made, [2.98, 3.22], RANGE);
    pulls.signal.push((m.signal - 150) / m.error);
    pulls.mass.push((m.mass - 3.1) / m.massError);
  }
  for (const [name, list] of Object.entries(pulls)) {
    const mean = list.reduce((s, x) => s + x) / list.length;
    const spread = Math.sqrt(list.reduce((s, x) => s + (x - mean) ** 2, 0) / list.length);
    assert.ok(Math.abs(mean) < 0.15, `${name}: mean pull ${mean}`);
    assert.ok(Math.abs(spread - 1) < 0.1, `${name}: spread of pulls ${spread}`);
  }
});

test("a window at the edge or with nothing in it gives no particle", () => {
  assert.ok(measure(masses(), [2.05, 2.4], RANGE).problem);
  assert.equal(measure([], [3, 3.2], RANGE).clear, false);
});
