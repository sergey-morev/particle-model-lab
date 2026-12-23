import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { ATOMS, BOHR, BREAKS, NUCLEON, TENSION } from "../src/data/inside.js";
import { parseReferences } from "../src/data/references.js";
import { REST, SIDE, cloudRadius, electron, holds, nucleus, outcomes, reach, snap, stored } from "../src/physics/inside.js";
import { makeRng } from "../src/physics/rng.js";

const close = (a, b, part, what) => assert.ok(Math.abs(a / b - 1) < part, `${what}: ${a}, expected ${b}`);
const CHARGE = { proton: 1, neutron: 0, "Δ⁺⁺": 2, "Δ⁻": -1, "π⁺": 1, "π⁻": -1, "π⁰": 0 };

test("the electron clouds have the size the formulas give", () => {
  const rng = makeRng(4);
  const mean = (shell) => { let s = 0; for (let i = 0; i < 40000; i++) s += Math.hypot(...electron(shell, rng)); return s / 40000; };
  close(mean([1, 1, 1]), 1.5 * BOHR, 0.01, "mean distance in hydrogen");
  const charges = Object.values(ATOMS).flatMap(({ shells }) => shells.map(([, , z]) => Number(z.toFixed(6))));
  assert.deepEqual(charges, [1, 1.7, 5.7, 3.25], "charges the electrons feel, by the rules of Slater");
  close(mean([4, 2, 3.25]), (5 / 3.25) * BOHR, 0.01, "outer electrons of carbon");
  close(cloudRadius(ATOMS.hydrogen), 2.6612 * BOHR, 1e-4, "90% of hydrogen");
  let within = 0;
  const edge = cloudRadius(ATOMS.carbon);
  for (let i = 0; i < 60000; i++) if (Math.hypot(...electron(ATOMS.carbon.shells[i % 3 ? 1 : 0], rng)) < edge) within++;
  close(within / 60000, 0.9, 0.01, "90% of carbon");
});

test("each nucleus has its measured charge radius, no two nucleons overlap, and the chosen one is in the middle", () => {
  for (const [name, atom] of Object.entries(ATOMS)) for (const first of atom.nucleons > 1 ? ["p", "n"] : ["p"]) {
    const all = nucleus(atom, first);
    assert.equal(all.length, atom.nucleons);
    assert.equal(all.filter((n) => n.kind === "p").length, atom.shells.reduce((s, [n]) => s + n, 0), name);
    assert.deepEqual([all.at(-1).kind, ...all.at(-1).at], [first, 0, 0, 0]);
    const centre = [0, 1, 2].map((i) => all.reduce((s, n) => s + n.at[i], 0) / all.length);
    const square = all.reduce((s, n) => s + n.at.reduce((r, v, i) => r + (v - centre[i]) ** 2, 0), 0) / all.length;
    close(Math.sqrt(square + NUCLEON ** 2), atom.radius, 1e-9, name);
    all.forEach((a, i) => all.slice(i + 1).forEach((b) => assert.ok(Math.hypot(...a.at.map((v, j) => v - b.at[j])) > 2 * NUCLEON, name)));
  }
});

test("the three strings grow exactly as the pull does", () => {
  const across = (SIDE * Math.sqrt(3)) / 2;
  const shortest = (distance) => { // total length from the best meeting point on the axis
    let best = Infinity;
    for (let x = -SIDE / 2; x < SIDE; x += 1e-4) best = Math.min(best, 2 * Math.hypot(x + SIDE / 2, across) + Math.abs(distance - SIDE / 2 - x));
    return best;
  };
  for (const d of [0.9, 1.05, 1.2]) close(shortest(d) - shortest(REST), d - REST, 1e-3, `at ${d} fm`);
  close(stored(BREAKS), TENSION * (1.224 - 0.84075), 1e-9, "energy at the break");
  close(stored(reach(0.135)), 0.135, 1e-9, "distance for an energy");
  assert.ok(holds(REST) && !holds(BREAKS));
});

test("a broken string keeps charge and energy and never frees a quark", () => {
  for (const nucleon of ["p", "n"]) for (const pulled of ["u", "d"]) {
    for (const o of outcomes(nucleon, pulled)) {
      assert.equal(CHARGE[o.baryon] + CHARGE[o.meson], nucleon === "p" ? 1 : 0, JSON.stringify(o));
      assert.ok(o.cost > 0.13);
    }
    const rng = makeRng(1);
    const seen = new Set(Array.from({ length: 200 }, () => { const o = snap(nucleon, pulled, rng); assert.ok(o.cost < stored(BREAKS)); return `${o.baryon} ${o.meson}`; }));
    const wanted = { pu: ["neutron π⁺", "proton π⁰"], pd: ["proton π⁰"], nu: ["neutron π⁰"], nd: ["neutron π⁰", "proton π⁻"] };
    assert.deepEqual([...seen].sort(), wanted[nucleon + pulled]);
  }
});

test("every atom names sources that are in the list", () => {
  const known = parseReferences(readFileSync(new URL("../REFERENCES.csv", import.meta.url), "utf8"));
  const page = readFileSync(new URL("../src/quarks.js", import.meta.url), "utf8");
  const named = [...page.matchAll(/, \[((?:"[a-z0-9-]+"(?:, )?)+)\]\]?;?/g)].flatMap(([, list]) => list.match(/[a-z0-9-]+/g));
  assert.ok(named.length > 5);
  for (const id of [...named, ...Object.values(ATOMS).flatMap((a) => a.refs)]) assert.equal(known.get(id)?.status, "in use", id);
});
