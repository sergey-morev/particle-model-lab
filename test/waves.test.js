import assert from "node:assert/strict";
import { test } from "node:test";
import { PDG } from "../src/data/pdg.js";
import { makeRng } from "../src/physics/rng.js";
import { HYDROGEN, SLITS, bohrRadius, flavours, pairRate, proton, quarkonium, sampler, slits } from "../src/physics/waves.js";

const close = (a, b, share, what) => assert.ok(Math.abs(a / b - 1) < share, `${what}: ${a}, expected ${b}`);

test("hydrogen clouds add up to one electron, and a muon sits 186 times closer", () => {
  for (const [name, { density, size }] of Object.entries(HYDROGEN)) {
    let sum = 0;
    const [dr, dc] = [size / 400, 0.01];
    for (let r = dr / 2; r < 3 * size; r += dr) for (let c = -1 + dc / 2; c < 1; c += dc) sum += density(r, c) * 2 * Math.PI * r * r * dr * dc;
    close(sum, 1, 0.002, name);
  }
  const [electron, muon] = ["e", "mu"].map((key) => bohrRadius(PDG.particles[key].mass.value));
  close(electron, 52.9177, 0.001, "Bohr radius, pm");
  close(electron / muon, 186, 0.002, "ratio");
});

test("heavy quark pairs match the published wave functions at the origin", () => {
  // |R(0)|^2 in GeV^3: Eichten and Quigg 1995, last columns of tables I and II.
  for (const [mass, state, published] of [[1.84, 0, 1.454], [1.84, 1, 0.927], [5.18, 0, 14.05], [5.18, 1, 5.668]]) {
    const found = quarkonium(mass, state);
    close(found.origin, published, 0.01, `${mass} GeV, state ${state}`);
    let sum = 0;
    for (let r = 0.0005; r < 4; r += 0.001) sum += found.density(r) * (r / 0.1973269804) ** 2 * (0.001 / 0.1973269804);
    close(sum, 1, 0.01, "norm");
  }
});

test("neutrino chances add up to one, start pure and differ for antineutrinos only through CP violation", () => {
  for (const from of [0, 1, 2]) for (const path of [0, 295 / 0.6, 1300, 17000]) for (const anti of [false, true]) {
    const p = flavours(from, path, anti);
    assert.ok(Math.abs(p[0] + p[1] + p[2] - 1) < 1e-9 && p.every((x) => x > -1e-9), JSON.stringify(p));
    if (!path) assert.ok(Math.abs(p[from] - 1) < 1e-12);
  }
  // Reversing time as well as charge gives the same chance (CPT).
  assert.ok(Math.abs(flavours(1, 500)[0] - flavours(0, 500, true)[1]) < 1e-12);
  assert.ok(Math.abs(flavours(1, 500)[0] - flavours(1, 500, true)[0]) > 1e-3);
  assert.ok(flavours(1, 500)[1] < 0.05, "a muon neutrino has almost gone at the first minimum");
});

test("two slits give dark stripes half way between bright ones", () => {
  const gap = (SLITS.wave * SLITS.screen) / SLITS.apart;
  assert.equal(slits(0), 1);
  assert.ok(slits(gap / 2) < 1e-20 && slits(gap) > 0.7);
});

test("dots land where the density says", () => {
  const pick = sampler((x) => (x > 0 ? 3 : 1), 2, makeRng(3));
  let right = 0;
  for (let i = 0; i < 20000; i++) {
    const [x, y] = pick();
    assert.ok(Math.abs(x) <= 2 && Math.abs(y) <= 2);
    if (x > 0) right++;
  }
  assert.ok(Math.abs(right / 20000 - 0.75) < 0.015, String(right));
});

test("the proton holds two up quarks and one down quark, and its parts carry all its momentum", () => {
  const sums = { up: 0, down: 0, momentum: 0 };
  const steps = 40000;
  for (let i = 0; i < steps; i++) {
    const from = Math.log(1e-9);
    const x = Math.exp(from - ((i + 0.5) / steps) * from);
    const p = proton(x);
    const dx = (-from / steps) * x;
    sums.up += ((p.u - p["ū"]) / x) * dx;
    sums.down += ((p.d - p["d̄"]) / x) * dx;
    sums.momentum += (p.u + p.d + p.s + p.g + p["ū"] + p["d̄"] + p["s̄"]) * dx;
  }
  close(sums.up, 2, 0.01, "up quarks");
  close(sums.down, 1, 0.01, "down quarks");
  close(sums.momentum, 1, 0.01, "momentum");
});

test("tau pairs start at twice the tau mass and approach the simple high-energy rate", () => {
  const mass = PDG.particles.tau.mass.value;
  assert.equal(pairRate(2 * mass, mass), 0);
  assert.ok(pairRate(2 * mass + 0.05, mass) > 1);
  close(pairRate(200, mass), 86.8 / 200 ** 2, 1e-4, "far above");
});

test("the mass limit of the electron neutrino holds for all three masses", () => {
  // Eq. 14.97 of the PDG 2026 review: the limit is on a mean of the squared masses. The numbers are those of its table 14.7.
  const [m21, m32, s12, s13] = [7.49e-5, 2.438e-3, 0.308, 0.02215];
  const limit = PDG.particles.nu.mass.value * 1e9;
  const light = limit ** 2 - m21 * (1 - (1 - s13) * (1 - s12)) - m32 * s13;
  const masses = [light, light + m21, light + m21 + m32].map(Math.sqrt);
  assert.deepEqual(masses.map((m) => m.toFixed(2)), ["0.45", "0.45", "0.45"]);
});
