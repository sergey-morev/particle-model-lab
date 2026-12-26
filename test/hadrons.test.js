import assert from "node:assert/strict";
import { test } from "node:test";
import { TASKS } from "../src/data/hadron-model.js";
import { HADRONS } from "../src/data/hadrons.js";
import { KNOWN, bare, charge, forbidden, leftOver, measured, predicted, spinOf } from "../src/physics/hadrons.js";

const bag = (text) => [...text];
const signs = (text, aligned) => measured(bag(text), aligned).map((h) => h.sign);

test("the colours cancel exactly where the charge is whole", () => {
  const letters = [..."udscbUDSCB"];
  const all = (n) => (n ? all(n - 1).flatMap((rest) => letters.map((q) => [...rest, q])) : [[]]);
  for (const n of [1, 2, 3, 4]) {
    for (const quarks of all(n)) assert.equal(leftOver(quarks) === 0, charge(quarks) % 3 === 0, quarks.join(""));
  }
  assert.deepEqual(["u", "ud", "uU", "uud", "uuUD", "uudcC", "uudd"].map((t) => leftOver(bag(t))), [1, 2, 0, 0, 0, 0, 1]);
});

test("quarks find their particle in any order, antiquarks their antiparticle", () => {
  assert.deepEqual([signs("uud"), signs("dud"), signs("Du"), signs("cC", true), signs("sss", true), signs("uds")], [["p"], ["n"], ["π⁺"], ["J/ψ"], ["Ω⁻"], ["Λ", "Σ⁰"]]);
  assert.deepEqual([signs("uuu", true), signs("uud", true), signs("ssS"), signs("CcduU"), signs("cDcU")], [["Δ⁺⁺"], ["Δ⁺"], [], [], ["Tcc(3875)⁺"]]);
  assert.deepEqual(measured(bag("UUD")).map((h) => [h.sign, h.anti]), [["p", true]]);
  assert.equal(measured(bag("Ud"))[0].anti, true);
  assert.ok(!measured(bag("uU"))[0].anti);
  assert.ok(forbidden(bag("uuu"), false) && !forbidden(bag("uuu"), true) && !forbidden(bag("uud"), false));
});

test("each hadron in the list is allowed, and no two share a sign", () => {
  for (const h of KNOWN) {
    for (const quarks of h.quarks) {
      assert.equal(leftOver(bag(quarks)), 0, h.sign);
      const aligned = ["1", "3/2"].includes(h.spin);
      assert.ok(!forbidden(bag(quarks), aligned), h.sign);
      if (quarks.length < 4) assert.equal(spinOf(bag(quarks), aligned), h.spin, h.sign);
    }
  }
  assert.equal(new Set(KNOWN.map((h) => h.sign)).size, KNOWN.length);
  for (const h of KNOWN) {
    const printed = (h.sign.match(/⁺/g) ?? []).length - (h.sign.match(/⁻/g) ?? []).length + (h.sign === "p" ? 1 : 0);
    for (const quarks of h.quarks) assert.equal(charge(bag(quarks)), 3 * printed, h.sign);
  }
  // PDG listing of Tcc(3875)+: 0.36 MeV below D0 and D*+, which weigh 1864.84 and 2010.26 MeV.
  assert.ok(Math.abs(1000 * KNOWN.at(-1).mass.value - 3874.74) < 0.1);
});

test("the model gives the masses printed in arXiv:1408.5877", () => {
  // Tables I, II, IV, VI and text of sections V and VI. MeV.
  const printed = [
    ["uud", false, [939]], ["uuu", true, [1239]], ["uds", false, [1114, 1179]], ["uus", false, [1179]], ["uus", true, [1381]],
    ["uss", false, [1327]], ["uss", true, [1529]], ["sss", true, [1682]],
    ["uD", false, [140]], ["uD", true, [780]], ["uS", false, [485]], ["uS", true, [896]], ["sS", true, [1032]],
    ["udc", false, [2286.5, 2444]], ["uuc", true, [2507.7]], ["usc", false, [2475.3, 2565.4]], ["usc", true, [2632.6]], ["ssc", false, [2692.1]], ["ssc", true, [2762.8]],
    ["udb", false, [5619.5, 5805.1]], ["uub", true, [5826.7]], ["usb", false, [5801.5, 5921.3]], ["usb", true, [5944.1]], ["ssb", false, [6042.8]], ["ssb", true, [6066.7]],
    ["ucc", false, [3627]], ["ucc", true, [3690]], ["ubb", false, [10162]], ["ubb", true, [10184]],
  ];
  for (const [quarks, aligned, masses] of printed) {
    const ours = predicted(bag(quarks), aligned).map((m) => m.mass);
    assert.equal(ours.length, masses.length, quarks);
    masses.forEach((mass, i) => assert.ok(Math.abs(ours[i] - mass) < 1.3, `${quarks}: ${ours[i]} is not ${mass}`));
  }
  for (const [quarks, aligned] of [["sS", false], ["cS", false], ["cC", true], ["cB", false], ["ccc", true], ["scc", false], ["ucb", false], ["uuu", false], ["uu", false], ["uudcC", false]]) assert.deepEqual(predicted(bag(quarks), aligned), [], quarks);
});

test("the model stays close to what was measured", () => {
  let worst = 0;
  for (const h of HADRONS) {
    if (h.sign.startsWith("η") || h.quarks[0].length > 3) continue;
    const masses = predicted(bag(h.quarks[0]), ["1", "3/2"].includes(h.spin)).map((m) => m.mass);
    if (!masses.length) continue;
    worst = Math.max(worst, Math.min(...masses.map((m) => Math.abs(m - 1000 * h.mass.value))));
  }
  assert.ok(worst < 20, `${worst} MeV`);
});

test("the quarks of a proton weigh about 1% of it", () => {
  const share = bare(bag("uud")) / measured(bag("uud"))[0].mass.value / 1000;
  assert.ok(share > 0.008 && share < 0.012, share);
});

test("every task can be solved, and not by an empty bag", () => {
  const answers = [["uud"], ["udd"], ["uD"], ["uuu", true], ["sss", true], ["cC", true], ["sss", true], ["uudcC"]];
  const look = (text, aligned) => ({ quarks: bag(text), charge: charge(bag(text)), found: measured(bag(text), aligned) });
  TASKS.forEach((task, i) => {
    assert.ok(task.fits(look(...answers[i])), task.name);
    for (const wrong of ["", "u", "uu"]) assert.ok(!task.fits(look(wrong)), task.name);
  });
});

test("the printed masses and the lives are those of PDG 2026", () => {
  const UNIT = { MeV: 1e-3, GeV: 1, u: 0.93149410372 };
  for (const { sign, mass } of HADRONS) {
    if (mass.limit) continue;
    const [, number, unit] = mass.text.match(/^\(?([\d.]+).*?([A-Za-z]+)$/);
    assert.ok(Math.abs((Number(number) * UNIT[unit]) / mass.value - 1) < 2e-4, `${sign}: ${mass.text} against ${mass.value}`);
  }
  // Mean lives in seconds as PDG prints them.
  for (const [sign, life] of [["π⁺", 2.6033e-8], ["Λ", 2.617e-10], ["n", 878.3], ["Ω⁻", 8.21e-11], ["Λc⁺", 2.026e-13], ["Ξcc⁺⁺", 2.56e-13], ["B⁺", 1.637e-12]]) {
    const ours = HADRONS.find((h) => h.sign === sign).life.value;
    assert.ok(Math.abs(ours / life - 1) < 1e-3, `${sign}: ${ours}`);
  }
});
