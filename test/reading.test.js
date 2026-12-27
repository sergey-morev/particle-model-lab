import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { KINDS } from "../src/data/chamber.js";
import { radius } from "../src/physics/chamber.js";
import { judge, middle, momentumOf, shown, toCsv, tracks } from "../src/physics/reading.js";

const page = readFileSync(new URL("../task-track.html", import.meta.url), "utf8");
const sheets = Array.from({ length: 300 }, (_, seed) => tracks(seed));
// A reader who is off by a share of the radius on both sides.
const readBy = (track, share) => Object.fromEntries(["upper", "lower"].map((half) => {
  const r = radius(track[half].middle.p, track.field);
  return [half, [r * (1 - share), r * (1 + share)]];
}));

test("a sheet holds three different fields, a light particle and a proton, in any order", () => {
  const seen = new Set();
  for (const list of sheets) {
    assert.deepEqual(list.map((t) => t.field).sort(), [1, 1.5, 2]);
    const families = list.map((t) => KINDS[t.kind].family);
    assert.ok(families.includes("e") && families.includes("p"));
    assert.equal(families.filter((f) => f === "p").length, 1);
    seen.add(families.join());
    list.forEach((t, i) => seen.add(`${i}${t.kind}${t.up}`));
  }
  assert.equal([...seen].filter((s) => s.includes(",")).length, 9, "every order of families comes up"); // three of e e p, six of e mu p
  assert.equal([...seen].filter((s) => !s.includes(",")).length, 30, "every kind flies both ways in every place");
  assert.deepEqual(tracks(5).map((t) => [t.kind, t.up, t.field]), tracks(5).map((t) => [t.kind, t.up, t.field]));
});

test("two circles give a momentum and, if they do not overlap, a direction", () => {
  assert.ok(Math.abs(middle([10, 40]) - 20) < 1e-12);
  assert.ok(Math.abs(momentumOf([20, 20], 1.5) - 90) < 0.1); // p = 0.3 B R: 0.3 · 1.5 T · 0.2 m = 0.09 GeV
  assert.equal(shown({ upper: [10, 12], lower: [20, 22] }), "up"); // the tighter bend comes after the lead
  assert.equal(shown({ upper: [20, 22], lower: [10, 12] }), "down");
  assert.equal(shown({ upper: [10, 21], lower: [20, 22] }), null);
});

test("ranges of 5% never show a wrong way, and rarely decide for a proton, as the teacher is told", () => {
  const change = [];
  const open = { e: [0, 0], mu: [0, 0], p: [0, 0] };
  for (const track of sheets.flat()) {
    const way = shown(readBy(track, 0.05));
    const { family } = KINDS[track.kind];
    assert.ok(way === null || way === (track.up ? "up" : "down"));
    open[family][way === null ? 0 : 1]++;
    if (family === "p") change.push(radius(track.before.middle.p, 1) / radius(track.after.middle.p, 1) - 1);
  }
  assert.ok(open.e[0] < 0.05 * open.e[1], `light: ${open.e}`);
  assert.ok(open.p[0] > open.p[1], `proton: ${open.p}`);
  change.sort((a, b) => a - b);
  assert.match(page, /its bend changes by only about a tenth/);
  assert.ok(Math.abs(change[change.length >> 1] - 0.1) < 0.03, `${change[change.length >> 1]}`);
});

test("a row is judged by its direction, its name and whether they fit together", () => {
  const track = sheets.flat().find((t) => t.kind === "e+" && t.up);
  const row = (way, name) => ({ ...readBy(track, 0.05), way, name });
  const all = (way, name) => { const j = judge(row(way, name), track); return [j.way, j.name, j.clash]; };
  assert.deepEqual(all("up", "e+"), ["right", "right", false]);
  assert.deepEqual(all("down", "e-"), ["wrong", "sign", false], "an electron flying down bends the same way");
  assert.deepEqual(all("up", "e-"), ["right", "sign", true]);
  assert.deepEqual(all("up", "p"), ["right", "wrong", false]);
  assert.deepEqual(all("down", "mu+"), ["wrong", "wrong", true]);
  assert.deepEqual(all("open", "open"), ["open", "open", false]);
  assert.deepEqual(judge(row("up", "e+"), track).held, ["upper", "lower"]);
  assert.deepEqual(judge({ ...row("up", "e+"), lower: [3, 3.1] }, track).held, ["upper"]);
});

test("the file holds the table", () => {
  const [head, line] = toCsv([{ track: 2, field: 1.5, upper: [10, 40], lower: [20, 20], drops: [1.234, 4], way: "open", name: "p" }]).trim().split("\n");
  assert.equal(line, "2,1.5,10.0,40.0,20.0,20.0,90,90,1.23,4.00,open,p");
  assert.equal(head.split(",").length, line.split(",").length);
});
