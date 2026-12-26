import assert from "node:assert/strict";
import { test } from "node:test";
import { AIR, FIELD, KINDS, LEAD } from "../src/data/chamber.js";
import { count, cross, density, loss, momentum, radius, scatter, throughLead } from "../src/physics/chamber.js";
import { makeRng } from "../src/physics/rng.js";

const near = (a, b, share, what) => assert.ok(Math.abs(a / b - 1) < share, `${what ?? ""} ${a} is not ${b}`);
const MUON = KINDS["mu-"].mass;

test("energy loss agrees with the PDG tables for muons in air and lead", () => {
  // Columns of the tables: momentum in MeV, ionization and its part below 0.05 MeV, in MeV cm2/g.
  for (const [p, all, soft] of [[47.04, 7.039, 6.453], [100.3, 2.847, 2.451], [176.4, 2.013, 1.669], [596.4, 1.875, 1.442], [1101, 2.02, 1.505]]) {
    near(loss(p, MUON, AIR), all, 0.003, "air");
    near(loss(p, MUON, AIR, 0.05), soft, 0.003, "air, soft");
  }
  for (const [p, all, soft] of [[47.04, 3.823, 3.358], [100.3, 1.666, 1.352], [176.4, 1.215, 0.9426], [596.4, 1.175, 0.8313], [1101, 1.27, 0.8613]]) {
    near(loss(p, MUON, LEAD), all, 0.03, "lead");
    near(loss(p, MUON, LEAD, 0.05), soft, 0.03, "lead, soft");
  }
});

test("a muon comes out of the lead with the range the PDG table gives", () => {
  // Range 9.600 g/cm2 at 30 MeV and 15.21 at 40 MeV: after 5.61 g/cm2 a muon of 40 MeV has 30 left.
  near(throughLead(100.3, KINDS["mu-"], (15.21 - 9.6) / LEAD.density, makeRng(1)), 85.09, 0.01);
  assert.equal(throughLead(47, KINDS["mu-"], 0.6, makeRng(1)), 0, "a muon of 10 MeV stops after 1.5 g/cm2");
});

test("photons take all but 1/e of an electron's energy in one radiation length", () => {
  const rng = makeRng(2);
  const start = 1e6; // MeV: far above the energies where ionization counts
  let sum = 0;
  for (let i = 0; i < 4000; i++) sum += throughLead(start, KINDS["e-"], LEAD.radiation / LEAD.density, rng) / start;
  near(sum / 4000, Math.exp(-1), 0.04);
});

test("bend and momentum are two sides of p = 0.3 B R", () => {
  near(momentum(100, 1), 300, 0.001);
  near(radius(momentum(14, 1.5), 1.5), 14, 1e-9);
});

test("side pushes follow eq. 34.16", () => {
  // One radiation length at beta = 1: 13.6 MeV over the momentum.
  // PDG 2026, atomic and nuclear properties of lead: 6.37 g/cm2 and 11.35 g/cm3.
  near(LEAD.radiation, 6.37, 1e-9);
  near(LEAD.density, 11.35, 1e-9);
  near(scatter(1e4, KINDS["e-"].mass, LEAD.radiation / LEAD.density), 13.6 / 1e4, 1e-6);
});

test("every track can be read: direction, charge and kind", () => {
  const families = Object.values(KINDS).filter((k) => k.charge > 0);
  for (const kind of Object.keys(KINDS)) {
    let known = 0;
    for (let seed = 0; seed < 200; seed++) {
      const track = cross(kind, 1.5, makeRng(seed));
      const [before, after] = [track.before, track.after];
      assert.ok(after.points[0].p < before.points.at(-1).p, "lead slows down");
      assert.ok(radius(after.middle.p, 1.5) < radius(before.middle.p, 1.5), "tighter bend after the lead");
      for (const { points } of [before, after]) {
        assert.equal(Math.sign(points.at(-1).y - points[0].y) || 1, track.up ? 1 : -1, "both halves fly the same way");
        assert.ok(points.at(-1).p < points[0].p, "the gas slows it down along the flight");
        assert.equal(Math.sign(points[0].angle - points.at(-1).angle), KINDS[kind].charge, "positive turns clockwise");
      }
      const misfit = (mass) => [before, after].reduce((sum, half) => {
        const { density: n, error } = count(half);
        const ideal = density(half.middle.p, mass);
        return sum + (n - ideal) ** 2 / (error ** 2 + (0.06 * ideal) ** 2);
      }, 0);
      const best = families.reduce((a, b) => (misfit(b.mass) < misfit(a.mass) ? b : a));
      known += best.family === KINDS[kind].family ? 1 : 0;
    }
    assert.ok(known >= 190, `${kind}: ${known} of 200`);
  }
});

test("the magnet changes the bend, not the particle", () => {
  for (const kind of Object.keys(KINDS)) {
    for (let seed = 0; seed < 100; seed++) {
      const [weak, strong] = [FIELD.least, FIELD.most].map((field) => cross(kind, field, makeRng(seed)));
      assert.equal(weak.after.points[0].p, strong.after.points[0].p);
      assert.equal(weak.up, strong.up);
    }
  }
});
