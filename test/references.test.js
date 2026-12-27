import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { PDG } from "../src/data/pdg.js";
import { parseReferences } from "../src/data/references.js";
import { species } from "../src/data/species.js";
import { TILES } from "../src/data/table.js";
import { VISUALS } from "../src/data/visuals.js";
import * as format from "../src/ui/format.js";

const text = readFileSync(new URL("../REFERENCES.csv", import.meta.url), "utf8");
const known = parseReferences(text);

test("every reference has all its fields, one link and one id", () => {
  const rows = [...known.values()];
  assert.equal(rows.length, text.trim().split("\n").length - 1);
  for (const row of rows) {
    assert.equal(Object.values(row).filter(Boolean).length, 8, row.id);
    assert.match(row.status, /^(in use|original|planned)$/, row.id);
    assert.match(row.licence, /^(CC|arXiv|publisher|not stated)/, `${row.id}: name the licence`);
    assert.equal(row.status === "original", row.checked.startsWith("Not read by us"), `${row.id}: a paper nobody read is named for credit only`);
    assert.match(row.link, /^https:\/\//, row.id);
  }
  for (const column of ["link", "short"]) assert.equal(new Set(rows.map((r) => r[column])).size, rows.length, column);
  assert.ok(text.includes(PDG.citation), "the PDG citation matches the data file");
});

test("every tile and every picture names its sources", () => {
  for (const tile of TILES) {
    const visual = VISUALS[tile.id];
    assert.ok(visual?.badge && visual.text, tile.title);
    for (const refs of [tile.refs, visual.refs]) {
      assert.ok(refs.length, tile.title);
      for (const id of refs) assert.equal(known.get(id)?.status, "in use", `${tile.title}: ${id}`);
    }
  }
});

test("no figure is copied from a paper", () => {
  const root = new URL("../", import.meta.url);
  const pictures = ["", "data/", "src/", "docs/"].flatMap((dir) => readdirSync(new URL(dir, root), { recursive: dir !== "" })).filter((name) => /\.(png|jpe?g|gif|svg|webp|pdf)$/i.test(name));
  assert.deepEqual(pictures, []);
});

test("every outside link on the pages is in the list, and every explanation carries a link", () => {
  const links = new Set([...known.values()].filter((r) => r.status !== "planned").map((r) => r.link));
  for (const page of ["index.html", "peak.html", "higgs.html", "collider.html", "quarks.html", "beams.html", "chamber.html", "hadrons.html", "task-z.html", "task-higgs.html", "task-track.html"]) {
    const html = readFileSync(new URL(`../${page}`, import.meta.url), "utf8");
    for (const [, link] of html.matchAll(/href="(https:[^"]+)"/g)) assert.ok(links.has(link), `${page}: ${link}`);
    for (const [, body] of html.matchAll(/<details[^>]*>([\s\S]*?)<\/details>/g)) assert.ok(body.includes("<a href="), page);
  }
});

test("every source in use is shown to the reader, and no picture rests on a paper nobody read", () => {
  const root = new URL("../", import.meta.url);
  const read = (dir, end) => readdirSync(new URL(dir, root), { recursive: dir !== "" }).filter((name) => name.endsWith(end)).map((name) => readFileSync(new URL(dir + name, root), "utf8")).join("\n");
  const [pages, code] = [read("", ".html"), read("src/", ".js")];
  for (const { id, link, status } of known.values()) {
    if (status === "in use") assert.ok(pages.includes(`href="${link}"`) || code.includes(`"${id}"`), `${id} is hidden`);
    else assert.ok(!code.includes(`"${id}"`), `${id} is ${status}`);
  }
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
  assert.deepEqual([-1, 2, 0, 3, -3, 6].map(format.charge), ["−1/3", "+2/3", "0", "+1", "−1", "+2"]);
  assert.equal(format.percent(0.0025), "0.25%");
  assert.equal(format.percent(7.5e-15), "7.5 × 10⁻¹³%");
});
