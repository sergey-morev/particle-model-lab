import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { LIMITS, MACHINES, MASSES, MUON_LIFE, PROTON, SIZES } from "../src/data/scales.js";
import { FILL, beta, fastest, fieldNeeded, gamma, holds, lag, lossShare, move, seen, smallest, speedFor } from "../src/physics/collider.js";
import { parseReferences } from "../src/data/references.js";
import * as format from "../src/ui/format.js";

const close = (a, b, part, what) => assert.ok(Math.abs(a / b - 1) < part, `${what}: ${a}, expected ${b}`);
const machine = (name) => MACHINES.find((m) => m.name === name);

test("real rings hold their real beams, and the magnets they need are the real ones", () => {
  for (const { name, ring } of MACHINES) assert.equal(holds(ring), null, name);
  const design = { ...machine("LHC").ring, u: speedFor(7000, PROTON) };
  close(fieldNeeded(design), 8.3, 0.01, "LHC at its design energy");
  close((FILL * machine("LHC").ring.size) / 2, 2800, 0.01, "bending radius of the LHC, PDG 2026");
  close(fieldNeeded(machine("Tevatron").ring), 4.4, 0.02, "Tevatron");
});

test("radiation follows PDG eq. 7.11, and LEP lost about 3% per turn", () => {
  const { ring, energy } = machine("LEP");
  const radius = (ring.fill * ring.size) / 2;
  close(lossShare(ring) * energy * 1000, (0.0885 * energy ** 4) / radius, 0.002, "MeV per turn");
  assert.ok(lossShare(ring) > 0.025 && lossShare(ring) < 0.036, String(lossShare(ring)));
  assert.equal(fastest({ ...ring, field: 8.3 }).limit, "radiation", "electrons in the tunnel of the LHC");
  assert.equal(fastest(machine("LHC").ring).limit, "magnets");
});

test("lengths shrink by gamma along the motion only, and time agrees", () => {
  const u = speedFor(6800, PROTON);
  close(gamma(u), 7247, 0.001, "gamma of an LHC proton");
  const view = seen({ u, size: 26659 / Math.PI });
  close(view.aroundSeen, 3.68, 0.002, "the LHC by the proton's ruler, m");
  close(view.aroundSeen / view.turnSeen, beta(u) * 299792458, 1e-9, "same speed by both rulers");
  close(seen({ u: 1, size: 1 }).across, Math.SQRT1_2, 1e-12, "gamma = root 2");
  close(lag(1e-3), 299792458, 0.002, "slow");
  close(lag(1e9), 299792458 / 2e18, 1e-6, "very fast");
  close(gamma(speedFor(3.0988, MASSES[1][1])) * MUON_LIFE, 64.4e-6, 0.002, "life of the muons in the g-2 ring, arXiv:hep-ex/0602035");
});

test("linked sliders always leave a ring that works and undo each other", () => {
  let ring = { ...machine("LHC").ring };
  for (const [, mass] of MASSES) for (const [name, size] of SIZES) {
    ring = move(ring, { mass, size }, true, LIMITS);
    assert.equal(holds(ring), null, name);
    close(smallest(ring), size, 1e-6, name);
    const slower = move(ring, { u: ring.u / 10 }, true, LIMITS);
    assert.ok(slower.size < size && holds(slower) === null, name);
  }
  const most = move(ring, { u: 1e13 }, true, LIMITS);
  assert.ok(holds(most) === null && most.size <= LIMITS.size[1]);
  assert.deepEqual(move(machine("LHC").ring, { u: 5 }, false, LIMITS), { ...machine("LHC").ring, u: 5 });
});

test("sizes name sources that are in the list", () => {
  const known = parseReferences(readFileSync(new URL("../REFERENCES.csv", import.meta.url), "utf8"));
  for (const [name, , ref] of SIZES) if (!/\d/.test(name)) assert.equal(known.get(ref)?.status, "in use", name);
});

test("lengths, times and speeds are written the way people read them", () => {
  assert.deepEqual([format.energy(0), format.length(0)], ["0 GeV", "0 m"]);
  assert.equal(format.length(12756200), "12,760 km");
  assert.equal(format.length(3.678), "3.68 m");
  assert.equal(format.length(2e-20), "2.0 × 10⁻²⁰ m");
  assert.equal(format.duration(8.9e-5), "89 μs");
  assert.equal(format.duration(1e13), "316,900 years");
  assert.equal(format.energy(6800), "6.8 TeV");
  assert.equal(format.ofLight(0.5), "50.0%");
  assert.equal(format.ofLight(9.52e-9), "99.99999905%");
});

// The rule that keeps the lab in parts: physics and data know nothing of the page, and levels know nothing of each other.
test("every part imports only what it may", () => {
  const src = new URL("../src/", import.meta.url);
  for (const name of readdirSync(src, { recursive: true }).filter((n) => n.endsWith(".js"))) {
    const folder = name.includes("/") ? name.split("/")[0] : "level";
    const text = readFileSync(new URL(name, src), "utf8");
    for (const [, from] of text.matchAll(/from "([^"]+)"/g)) {
      const target = new URL(from, new URL(name, src)).pathname.slice(src.pathname.length);
      assert.ok(target.includes("/"), `${name} imports the level ${target}`);
      if (["physics", "data"].includes(folder)) assert.ok(!target.startsWith("ui/"), `${name} imports ${target}`);
    }
    if (["physics", "data"].includes(folder)) assert.doesNotMatch(text, /\b(document|window|localStorage)\.\w/, name);
  }
});
