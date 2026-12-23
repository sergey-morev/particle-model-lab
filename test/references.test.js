import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { PDG } from "../src/data/pdg.js";
import { species } from "../src/data/species.js";
import { TILES } from "../src/data/table.js";
import * as format from "../src/ui/format.js";

const text = readFileSync(new URL("../REFERENCES.csv", import.meta.url), "utf8");
const cells = (line) => [...line.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)].slice(0, 7).map((m) => m[1]);

test("every reference has all its fields, one link and one id", () => {
  const rows = text.trim().split("\n").slice(1).map(cells);
  for (const row of rows) {
    assert.equal(row.filter(Boolean).length, 7, row[0]);
    assert.match(row[1], /^(in use|planned)$/, row[0]);
    assert.match(row[4], /^https:\/\//, row[0]);
  }
  for (const column of [0, 4]) assert.equal(new Set(rows.map((r) => r[column])).size, rows.length);
  assert.ok(text.includes(PDG.citation), "the PDG citation matches the data file");
});

test("the table has the 17 particles, each with an antiparticle name", () => {
  assert.equal(new Set(TILES.map((t) => t.id)).size, 17);
  for (const t of TILES) assert.ok(species(t.id).name && species(-t.id).name);
});

test("numbers are written the way people read them", () => {
  assert.equal(format.time(2.1969811e-6), "2.2 μs");
  assert.equal(format.time(2.6375e-25), "2.6 × 10⁻²⁵ s");
  assert.equal(format.mass(PDG.particles.tau.mass), "1776.93 ± 0.09 MeV");
  assert.equal(format.mass(PDG.particles.W.mass), "80.3625 ± 0.0077 GeV");
  assert.equal(format.charge(-1), "−1/3");
  assert.equal(format.percent(0.0025), "0.25%");
});
