import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { W_EVENTS } from "../src/data/w.js";
import { PDG } from "../src/data/pdg.js";
import { fourLeptonMasses, histogram, measure, measureWide, naturalShape, parseEvents, select } from "../src/physics/peak.js";
import { makeRng } from "../src/physics/rng.js";

const raw = readFileSync(new URL("../data/cms-301/dimuon-Jpsi.csv", import.meta.url));
const events = parseEvents(raw.toString());
const masses = (cuts) => select(events, cuts).map((e) => e.mass);
const RANGE = [2, 5];

function adler32(bytes) {
  let [a, b] = [1, 0];
  for (const byte of bytes) { a = (a + byte) % 65521; b = (b + a) % 65521; }
  return (b * 65536 + a).toString(16).padStart(8, "0");
}

test("the event file is the one CERN published", () => {
  assert.equal(adler32(raw), "a5149946"); // from the record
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

const HIGH = [60, 120];
const { mass: { value: MZ }, width: { value: GAMMA } } = PDG.particles.Z;
const pairs = [["Zmumu", "mu", "0d4cfe9f"], ["Zee", "e", "3ad4c332"]].map(([file, id, sum]) => {
  const bytes = readFileSync(new URL(`../data/cms-545/${file}.csv`, import.meta.url));
  return { file, sum, bytes, list: parseEvents(bytes.toString(), PDG.particles[id].mass.value) };
});

test("the Z files are the ones CERN published, with pair masses in the range the record states", () => {
  for (const { sum, bytes, list } of pairs) {
    assert.equal(adler32(bytes), sum);
    assert.equal(list.length, 10000);
    assert.ok(list.every((e) => e.mass > 60 && e.mass < 120 && e.leptons.every((m) => Number.isFinite(m.crowd))));
  }
});

test("the Z is there in muons and electrons alike, for any sensible window", () => {
  for (const { file, list } of pairs) {
    const good = select(list, { charges: "opposite", alone: true }).map((e) => e.mass);
    for (const window of [[86, 96], [84, 98], [82, 100], [80, 98], [86, 100]]) {
      const found = measureWide(good, window, HIGH, 1);
      assert.ok(found.clear && Math.abs(found.mass / MZ - 1) < 0.015, `${file} ${window} ${JSON.stringify(found)}`);
      assert.ok(found.massError >= found.windowError && found.windowError > 0.05);
    }
  }
  assert.equal(measureWide(select(pairs[0].list, { charges: "same" }).map((e) => e.mass), [86, 96], HIGH, 1).clear, false);
});

test("on made-up Z peaks the mass is right and the natural shape gives back every event", () => {
  const rng = makeRng(9);
  const ratios = [];
  const offs = [];
  for (let i = 0; i < 200; i++) {
    const made = [];
    for (let k = 0; k < 1200; k++) made.push(60 + 60 * rng());
    for (let k = 0; k < 6000; k++) made.push(MZ + (GAMMA / 2) * Math.tan(Math.PI * (rng() - 0.5)));
    const window = [86.2, 96.2];
    const m = measure(made, window, HIGH);
    offs.push(m.mass - MZ);
    const shape = naturalShape(m, window, GAMMA);
    // Height of the curve over its floor, turned back into a number of events.
    const floor = shape(1e9);
    ratios.push(((shape(m.mass) - floor) * Math.PI * GAMMA) / 2 / 6000);
    assert.ok(Math.abs(floor - 20) < 12, `floor ${floor}`);
  }
  const mean = (list) => list.reduce((s, x) => s + x) / list.length;
  assert.ok(Math.abs(mean(offs)) < 0.02, `mass off by ${mean(offs)}`);
  assert.ok(Math.abs(mean(ratios) - 1) < 0.01, `events back: ${mean(ratios)}`);
});

test("the four-lepton files are the ones CERN published, and the W counts add up", () => {
  const sums = { "2e2mu_2011": "e5c82ef4", "2e2mu_2012": "0fc901c2", "4e_2011": "0eb9cb89", "4e_2012": "46ee8bb8", "4mu_2011": "79684aae", "4mu_2012": "d176e9e1" };
  let masses = [];
  for (const [name, sum] of Object.entries(sums)) {
    const bytes = readFileSync(new URL(`../data/cms-5200/${name}.csv`, import.meta.url));
    assert.equal(adler32(bytes), sum, name);
    masses = masses.concat(fourLeptonMasses(bytes.toString()));
  }
  assert.equal(masses.length, 278);
  assert.ok(masses.every((m) => m > 50 && m < 1000));
  const counted = W_EVENTS.bins.reduce((s, n) => s + n);
  assert.ok(counted <= W_EVENTS.kept && counted > 0.98 * W_EVENTS.kept, String(counted));
});
