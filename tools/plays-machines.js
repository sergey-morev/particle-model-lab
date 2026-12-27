// Plays the levels Build a collider, Pull a quark and Smash particles. Used by check_pages.js.
// Expected numbers come from published values typed here and from formulas written here once more, not from the lab's code.
import assert from "node:assert/strict";
import { close, drawn, numbers, press, slide, texts } from "./plays.js";
import { numbersIn, says } from "./plays-events.js";

// PDG 2026: masses in GeV, the life of a muon in s, the speed of light in m/s.
const [E_MASS, MU_MASS, P_MASS, MU_LIFE, LIGHT] = [0.00051099895, 0.1056583755, 0.93827208943, 2.1969811e-6, 299792458];
const part = (a, b, by, what) => assert.ok(Math.abs(a / b - 1) <= by, `${what}: ${a}, expected ${b}`);
const paint = (page, name) => page.evaluate((n) => getComputedStyle(document.documentElement).getPropertyValue(`--${n}`).trim().toLowerCase(), name);
const chosen = (page, box) => page.locator(`${box} button[aria-pressed=true]`).allInnerTexts();
const say = async (page, id, text) => assert.equal((await page.innerText(id)).trim(), text);
const label = (page, id) => page.getAttribute(id, "aria-label");
const word = (drawing, text) => drawing.find((d) => d.what === "fillText" && d.at[0] === text);
const first = (text) => numbersIn(text)[0];

// Lines of a drawing: { line: colour, points }, in the order they were drawn.
function strokes(drawing) {
  const found = [];
  let points = [];
  for (const { what, at, line } of drawing) {
    if (what === "beginPath") points = [];
    if (what === "moveTo" || what === "lineTo") points.push(at);
    if (what === "stroke" && points.length) found.push({ line, points });
  }
  return found;
}
const yAt = (points, x) => {
  const i = Math.max(1, points.findIndex((p) => p[0] >= x));
  const [[x1, y1], [x2, y2]] = [points[i - 1], points[i]];
  return y1 + ((y2 - y1) * (x - x1)) / (x2 - x1);
};
// A straight scale through two points: from what is written to pixels, and back.
const scale = ([a, x], [b, y]) => ({ to: (v) => x + ((v - a) * (y - x)) / (b - a), back: (p) => a + ((p - x) * (b - a)) / (y - x) });

// ---- Build a collider

// PDG 2026, tables 32.2 and 32.4: energy in GeV, circumference in m, dipoles times their length in m, field in T.
const LHC = { energy: 6800, around: 26659, dipoles: 1232 * 14.3, field: 8.3 };
const TEVATRON = { energy: 980, around: 6280, dipoles: 774 * 6.12, field: 4.4 };
const LEP = { energy: 104.5, around: 26660, dipoles: (3280 / 2) * 11.66, field: 0.135 };
const bend = (m) => m.dipoles / (2 * Math.PI);
const needs = (p, radius) => p / (0.299792458 * radius); // PDG eq. 31.1
const lost = (energy, radius, mass) => (8.85e-5 * energy ** 3 * (E_MASS / mass) ** 4) / radius; // PDG eq. 7.11, as a share of the energy

async function limits(page) {
  const all = await drawn(page, "limits");
  const [near, far, low, high] = ["1 m", "100 km", "10⁰", "10⁸"].map((t) => word(all, t));
  const [X, Y] = [scale([0, near.at[1]], [5, far.at[1]]), scale([0, low.at[2] - 4], [8, high.at[2] - 4])];
  const accent = await paint(page, "accent");
  const dots = all.filter((d) => d.what === "arc");
  const main = strokes(all).filter((s) => s.line === accent);
  assert.deepEqual([dots.length, main.length], [1, 1], "one mark for you, one main line");
  return {
    you: [10 ** X.back(dots[0].at[0]), 10 ** Y.back(dots[0].at[1])],
    top: (size) => 10 ** Y.back(yAt(main[0].points, X.to(Math.log10(size)))),
    squares: all.filter((d) => d.what === "fillRect" && d.at[2] === 5).map((d) => [10 ** X.back(d.at[0] + 2.5), 10 ** Y.back(d.at[1] + 2.5)]),
    bold: texts(all),
    all,
  };
}

async function collider(page) {
  const [good, bad, grey] = [await paint(page, "accent"), await paint(page, "force"), await paint(page, "neutrino")];
  // It opens with the LHC as it is.
  let g = LHC.energy / P_MASS;
  let list = await numbers(page);
  assert.deepEqual([await chosen(page, "#machines"), await chosen(page, "#masses"), await chosen(page, "#sizes")], [["LHC"], ["proton"], ["LHC"]]);
  assert.equal(list["Speed"], "99.99999905% of light; 2.85 m/s slower than light"); // c / 2γ²
  close(first(list["Shrinks by γ"]), g, 1, "γ of a proton of 6.8 TeV");
  assert.equal(list["Straight through"], `8.49 km → ${(LHC.around / Math.PI / g).toFixed(2)} m`);
  assert.equal(list["Once around"], `26.7 km → ${(LHC.around / g).toFixed(2)} m`);
  assert.equal(list["One turn takes"], `${((1e6 * LHC.around) / LIGHT).toFixed(1)} μs → ${((1e9 * LHC.around) / LIGHT / g).toFixed(1)} ns`);
  assert.equal(list["Energy of the particle"], "6.8 TeV");
  assert.equal(list["Radiates per turn"], "almost nothing");
  assert.ok(!("Turns before it decays" in list), "a proton does not decay");
  await say(page, "#verdict", `The ring holds it. The magnets run at ${needs(6800, bend(LHC)).toFixed(2)} T.`);
  assert.deepEqual([await page.innerText("#speedText"), await page.innerText("#massText"), await page.innerText("#sizeText"), await page.innerText("#fieldText")], ["99.99999905% of light", "938 MeV, proton", "8.49 km, LHC", "8.3 T"]);
  // The ring: magnets on the measured share of it, the track in the colour of success.
  let ring = await drawn(page, "ring");
  const [whole, ...magnets] = ring.filter((d) => d.what === "arc" && d.at[2] > 6);
  assert.equal(magnets.length, 20);
  part(magnets.reduce((s, d) => s + d.at[4] - d.at[3], 0) / (2 * Math.PI), LHC.dipoles / LHC.around, 1e-3, "share of the ring with magnets");
  const onRing = ([x, y]) => Math.abs(Math.hypot(x - whole.at[0], y - whole.at[1]) / whole.at[2] - 1) < 1e-6;
  let [track] = strokes(ring).slice(-1);
  assert.ok(track.line === good && track.points.every(onRing), "the particle stays on the ring");
  assert.ok(word(ring, "8.49 km"));
  // What it sees: as tall, and thinner by γ.
  let flat = await drawn(page, "shrink");
  let shapes = flat.filter((d) => d.what === "ellipse");
  const tall = shapes[0].at[3];
  assert.ok(shapes[0].at[2] === tall && shapes.at(-1).at[3] === tall, "the height does not shrink");
  assert.equal(flat.find((d) => d.what === "stroke").line, grey);
  assert.ok(Math.abs(word(flat, "8.49 km").at[1] - word(flat, "our ruler").at[1]) < 1 && Math.abs(word(flat, "1.17 m").at[1] - word(flat, "its ruler").at[1]) < 1);
  assert.equal(await label(page, "#shrink"), "Flying straight through: 8.49 km by our ruler, 1.17 m by the particle's.");
  // The chart: you, LHC and LEP at their places, the main line where the magnets stop.
  let chart = await limits(page);
  part(chart.you[0], LHC.around / Math.PI, 0.05, "you: diameter"); part(chart.you[1], 6800, 0.1, "you: energy");
  part(chart.squares[0][1], 6800, 0.1, "LHC"); part(chart.squares[1][1], 104.5, 0.1, "LEP");
  for (const [size] of chart.squares) part(size, LHC.around / Math.PI, 0.05, "the tunnel both used");
  const most = 0.299792458 * 8.3 * bend(LHC);
  part(chart.top(LHC.around / Math.PI), most, 0.1, "the most this ring gives a proton");
  assert.deepEqual(texts(chart.all).filter((t) => /^(electron|muon|proton|LHC|LEP|you)$/.test(t)), ["electron", "muon", "proton", "LHC", "LEP", "you"]);

  // The other two real rings.
  await press(page, "#machines", "Tevatron");
  await say(page, "#verdict", `The ring holds it. The magnets run at ${needs(980, bend(TEVATRON)).toFixed(2)} T.`);
  assert.equal((await numbers(page))["Energy of the particle"], "980 GeV");
  await press(page, "#machines", "LEP");
  list = await numbers(page);
  close(first(list["Radiates per turn"]), 100 * lost(104.5, bend(LEP), E_MASS), 0.02, "LEP, % per turn");
  await say(page, "#verdict", `The ring holds it. The magnets run at ${needs(104.5, bend(LEP)).toFixed(3)} T.`);
  assert.deepEqual([await chosen(page, "#machines"), await chosen(page, "#masses")], [["LEP"], ["electron"]]);

  // Linked: a heavier particle, another ring, stronger magnets, each time as fast as the ring allows.
  await press(page, "#machines", "LHC");
  await say(page, "#linked", "Linked");
  await says(page, "#linkedNote", "Move the speed, and the ring grows to hold the particle.");
  await press(page, "#masses", "muon");
  list = await numbers(page);
  g = most / MU_MASS;
  part(first(list["Energy of the particle"]) * 1000, most, 0.002, "a muon in the LHC");
  part(first(list["Turns before it decays"]), (g * MU_LIFE * LIGHT) / LHC.around, 0.002, "turns before it decays");
  await says(page, "#numbers", "on average, if the ring holds it");
  await says(page, "#verdict", "The ring holds it. The magnets run at 8.3 T. This is the top speed here, and the magnets set it.");
  await press(page, "#masses", "electron");
  const top = Math.cbrt((0.04 * bend(LHC)) / 8.85e-5); // 4% per turn
  part(first((await numbers(page))["Energy of the particle"]), top, 0.005, "an electron in the LHC");
  await says(page, "#verdict", "This is the top speed here, and radiation sets it: stronger magnets would not help.");
  part((await limits(page)).top(LHC.around / Math.PI), top, 0.1, "the main line is now that of the electron");
  await press(page, "#masses", "proton");
  // Diameters: PDG 2026 (Earth, au); arXiv:astro-ph/9704216 for the galaxies, 26.8 and 43.2 kpc; 1 kpc = 3261.564 light-years.
  for (const [name, size, metres] of [["Earth", "12,760 km, Earth", 12756200], ["Earth's orbit", "2 au, Earth's orbit"], ["Neptune's orbit", "60 au, Neptune's orbit"], ["Kuiper belt", "100 au, Kuiper belt"],
    ["Milky Way", `${(Math.round(26.8 * 326.1564) * 10).toLocaleString("en-US")} light-years, Milky Way`], ["Andromeda", `${(Math.round(43.2 * 32.61564) * 100).toLocaleString("en-US")} light-years, Andromeda`], ["1000 km", "1,000 km", 1e6]]) {
    await press(page, "#sizes", name);
    await say(page, "#sizeText", size);
    assert.deepEqual(await chosen(page, "#sizes"), [name]);
    if (metres) part(first((await numbers(page))["Energy of the particle"]) * 1e6, 0.299792458 * 8.3 * (LHC.dipoles / LHC.around) * (metres / 2) * (metres > 1e7 ? 1 : 1e3), 0.005, `a proton in a ring of ${size}`);
  }
  // A known size snaps in, and more speed makes the ring grow in step.
  await slide(page, "#size", Math.log10(12756200) + 0.012);
  await say(page, "#sizeText", "12,760 km, Earth");
  await press(page, "#machines", "LHC");
  await slide(page, "#speed", Math.log10(LHC.energy / P_MASS) + 1);
  list = await numbers(page);
  part(numbersIn(list["Straight through"])[0], ((LHC.around / Math.PI) * 10 * needs(6800, bend(LHC))) / 8.3 / 1000, 0.02, "ten times the speed, a ring as much larger");
  await says(page, "#verdict", "The ring holds it.");

  // Not linked: it may fail. Too fast for the magnets: it leaves on a wider circle.
  await press(page, "#machines", "LHC");
  await page.click("#linked");
  await say(page, "#linked", "Not linked");
  assert.equal(await page.getAttribute("#linked", "aria-pressed"), "false");
  await says(page, "#linkedNote", "The ring may fail to hold the particle.");
  await slide(page, "#speed", 5);
  const p = P_MASS * 1e5;
  await say(page, "#verdict", `It flies out. This ring would need magnets of ${(needs(p, bend(LHC))).toFixed(0)} T, and you have 8.3 T. Take a larger ring, stronger magnets or a slower particle.`);
  await say(page, "#sizeText", "8.49 km, LHC");
  assert.match(await label(page, "#ring"), /^A ring 8\.49 km across\. It flies out\./);
  [track] = strokes(await drawn(page, "ring")).slice(-1);
  assert.equal(track.line, bad);
  assert.ok(track.points.slice(1).every(([x, y]) => Math.hypot(x - whole.at[0], y - whole.at[1]) >= whole.at[2] - 1e-6) && !onRing(track.points.at(-1)), "outside the ring");
  // An electron that radiates too much falls inwards; much faster, it does not finish a turn.
  await press(page, "#masses", "electron");
  for (const [energy, story] of [[200, "spirals"], [1000, "stops"]]) {
    await slide(page, "#speed", Math.log10(energy / E_MASS));
    const now = E_MASS * 10 ** Number(await page.inputValue("#speed"));
    const share = lost(now, bend(LHC), E_MASS);
    list = await numbers(page);
    if (story === "spirals") {
      close(first(list["Radiates per turn"]), 100 * share, 0.1, "share lost, %");
      await say(page, "#verdict", `It spirals in. It radiates ${list["Radiates per turn"].split(" ")[0]} of its energy on every turn, more than we allow. Take a larger ring or a heavier particle.`);
    } else {
      assert.ok(share > 1);
      assert.equal(list["Radiates per turn"], "more than it has");
      await say(page, "#verdict", "It does not get around. On one turn it would radiate more energy than it has. Stronger magnets do not help; a larger ring or a heavier particle does.");
    }
    [track] = strokes(await drawn(page, "ring")).slice(-1);
    const far = track.points.map(([x, y]) => Math.hypot(x - whole.at[0], y - whole.at[1]));
    assert.ok(track.line === bad && far.every((r, i) => !i || r < far[i - 1]), "inwards all the way");
  }
  // Linked again: the ring holds what it can.
  await page.click("#linked");
  await say(page, "#linked", "Linked");
  await says(page, "#verdict", "The ring holds it.", "radiation sets it");

  // The neutrino, with the energy of the particle. The chance through the Earth: table I of arXiv:1106.3723 (both currents, pb)
  // and 1.1e10 g/cm2 of matter (arXiv:hep-ph/9512364), with 6.022e23 nucleons in a gram.
  await press(page, "#machines", "LHC");
  assert.equal(await page.isVisible("#neutrinoBox"), false);
  await page.click("#neutrino");
  assert.equal(await page.isVisible("#neutrinoBox"), true);
  await say(page, "#neutrino", "Take the neutrino away");
  const caught = (pb) => 100 * (1 - Math.exp(-pb * 1e-36 * 1.1e10 * 6.02214076e23));
  const note = async () => page.innerText("#neutrinoNote");
  const between = (e, [e1, s1], [e2, s2]) => s1 * (s2 / s1) ** (Math.log(e / e1) / Math.log(e2 / e1));
  assert.match(await note(), /In the time of one turn it gets 26\.7 km away\. .* 6\.8 TeV, and [\d.]+% hit something/);
  close(Number((await note()).match(/([\d.]+)% hit/)[1]), caught(between(6800, [5000, 35.6], [10000, 62])), 0.2, "neutrinos of 6.8 TeV caught by the Earth, %");
  assert.match(await label(page, "#ring"), / A neutrino leaves the ring in a straight line\.$/);
  ring = await drawn(page, "ring");
  const way = strokes(ring).at(-1).points;
  assert.ok(word(ring, "neutrino") && way.every((q) => q[1] === whole.at[1] - whole.at[2]) && way[1][0] > way[0][0] + 50, "straight on from the top of the ring");
  await page.click("#linked");
  for (const [energy, words] of [[4e4, null], [9e6, /and practically all hit/], [5, /and fewer than 1 in 1000 hit/]]) {
    await slide(page, "#speed", Math.log10(energy / P_MASS));
    if (words) assert.match(await note(), words);
    else close(Number((await note()).match(/([\d.]+)% hit/)[1]), 66, 5, "at 40 TeV about two in three, %"); // 1 - 1/e = 63%, arXiv:1711.08119
  }
  await page.click("#neutrino");
  assert.equal(await page.isVisible("#neutrinoBox"), false);
  assert.ok(!word(await drawn(page, "ring"), "neutrino"));
  // Slow enough to see the shape: at γ = √2 the ring is an ellipse, and no word about thickness is needed.
  await press(page, "#masses", "muon");
  await slide(page, "#speed", 0);
  flat = await drawn(page, "shrink");
  shapes = flat.filter((d) => d.what === "ellipse");
  part(shapes.find((d) => d.at[0] > shapes[0].at[0] + 1).at[2] / tall, Math.SQRT1_2, 1e-6, "as thin as γ says");
  assert.ok(!texts(flat).some((t) => t.startsWith("drawn")));
  // The muons of Brookhaven, arXiv:hep-ex/0602035: γ = 29.3 gives 64.4 μs.
  await slide(page, "#speed", Math.log10(Math.sqrt(29.3 ** 2 - 1)));
  list = await numbers(page);
  const slower = Math.hypot(1, 10 ** Number(await page.inputValue("#speed"))) / 29.3; // the slider moves in steps
  part((first(list["Turns before it decays"]) * numbersIn(list["One turn takes"])[0]) / slower, 64.4, 0.01, "life of a muon in μs: turns times the time of a turn");
  // A wide screen has room for the name of the ring and for an honest word about the thickness of the line.
  await page.setViewportSize({ width: 1280, height: 900 });
  await press(page, "#machines", "LHC");
  assert.ok(word(await drawn(page, "ring"), "the LHC"));
  flat = await drawn(page, "shrink");
  shapes = flat.filter((d) => d.what === "ellipse");
  part(numbersIn(texts(flat).find((t) => t.startsWith("drawn")))[0], shapes.at(-1).at[2] / (shapes[0].at[3] / (LHC.energy / P_MASS)), 0.005, "how much too thick it is drawn");
  await press(page, "#sizes", "Milky Way");
  assert.ok(word(await drawn(page, "ring"), "as wide as the Milky Way"));
  for (const box of ["#badge", "#neutrinoBox", "#sources"]) assert.ok(await page.locator(`${box} .sources a`).count() >= 2, `${box} names its sources`);
}

// ---- Pull a quark

const [PI_PLUS, PI_ZERO, N_MASS, DELTA] = [0.13957039, 0.1349768, 0.93956542, 1.232]; // PDG 2026, GeV
const [PULL, REST, BREAK, BOHR] = [0.89, 0.84075, 1.224, 52.9177210544]; // GeV/fm hep-lat/0204011; proton radius PDG; fm 1902.04006; pm
const MASS = { proton: P_MASS, neutron: N_MASS, "Δ⁺⁺": DELTA, "Δ⁻": DELTA, "π⁺": PI_PLUS, "π⁻": PI_PLUS, "π⁰": PI_ZERO };
const MeV = (gev) => `${Number((1000 * gev).toPrecision(3))} MeV`;

// Distance from the nucleus that holds nine tenths of the electrons, in pm; shells: [electrons, n, charge felt]. Summed in small steps.
function nineTenths(shells) {
  const all = shells.reduce((s, [n]) => s + n, 0);
  const density = (r) => shells.reduce((s, [count, n, z]) => {
    const k = (2 * z) / (n * BOHR);
    let product = k;
    for (let i = 1; i <= 2 * n; i++) product *= (k * r) / i;
    return s + count * product * Math.exp(-k * r);
  }, 0);
  let [r, sum] = [0, 0];
  while (sum < 0.9 * all) sum += density((r += 0.01) - 0.005) * 0.01;
  return r;
}

const atRest = (page, id = "#pullText", text = "0.84 fm") => page.waitForFunction(([i, t]) => document.querySelector(i).textContent === t, [id, text]);
const quarksIn = (drawing) => drawing.filter((d) => d.what === "fillText" && /^[ud]$/.test(d.at[0]));

async function quarks(page) {
  // Three atoms: radius of the nucleus in fm (PDG 2026; arXiv:2305.11679; arXiv:2409.08193), charge felt by the rules of Slater.
  for (const [name, radius, shells, protons] of [["helium", 1.6786, [[2, 1, 1.7]], 2], ["carbon", 2.483, [[2, 1, 5.7], [4, 2, 6 - 2 * 0.85 - 3 * 0.35]], 6], ["hydrogen", 0.84075, [[1, 1, 1]], 1]]) {
    if (name === "helium") assert.deepEqual([await chosen(page, "#atoms"), await chosen(page, "#stages")], [["helium"], ["Atom"]], "it opens with helium");
    await press(page, "#atoms", name);
    await page.waitForTimeout(60);
    const wide = nineTenths(shells);
    await say(page, "#guideTitle", "The atom");
    await says(page, "#guide", `Nine tenths of the cloud lie within ${wide >= 100 ? wide.toFixed(0) : wide.toFixed(1)} pm of the centre.`, "The electrons are not balls on orbits.");
    part(first((await page.innerText("#guide")).split("its nucleus would be")[1]), (1e6 * radius) / (wide * 1000), 0.005, `${name}: mm for an atom of 1 km`);
    assert.match(await page.innerText("#guide"), /would be [\d.]+ mm wide\.$/);
    assert.equal(await label(page, "#scene"), `The atom. ${await page.innerText("#guide")}`);
    if (name === "hydrogen") {
      const all = await drawn(page, "scene");
      const height = await page.locator("#scene").evaluate((c) => c.clientHeight);
      const pm = (2 * 1.25 * wide) / height; // in a pixel: the picture is a quarter larger than the cloud
      close(first(await page.innerText("#across")), 2.5 * wide, 1, "height of the picture, pm");
      const seen = await paint(page, "electron");
      const dots = all.filter((d) => d.what === "fillRect" && d.fill === seen);
      assert.ok(dots.length > 4500 && dots.length <= 5000, `${dots.length} places of the electron`);
      // For the ground state the mean height above the middle is half the mean distance: 1.5 a0 / 2.
      part((dots.reduce((s, d) => s + Math.abs(d.at[1] + 0.9 - height / 2), 0) / dots.length) * pm, 0.75 * BOHR, 0.06, "how far the cloud spreads, pm");
      part(first(texts(all).find((t) => t.startsWith("nucleus, drawn"))), (4 * pm * 1000) / radius, 0.06, "how much too big the nucleus is drawn");
    }
    await press(page, "#stages", "Nucleus");
    await page.waitForTimeout(60);
    await says(page, "#guide", protons === 1 ? "The nucleus of hydrogen is a single proton." : `${protons} protons and ${protons} neutrons.`);
    await slide(page, "#zoom", 14);
    const letters = texts(await drawn(page, "scene"));
    assert.deepEqual(["p", "n"].map((k) => letters.filter((t) => t === k).length), [protons, protons > 1 ? protons : 0], "drawn as many as there are");
    assert.equal(await page.locator("#nucleons button").nth(1).isEnabled(), protons > 1, "hydrogen has no neutron");
  }
  // On the way in there is nothing to see, until the dot gives way to the nucleus itself: text and picture turn together.
  await slide(page, "#zoom", 12);
  await say(page, "#across", "2 pm from top to bottom");
  const turns = new Set();
  for (let at = 12; at < 14.05; at += 0.1) {
    await slide(page, "#zoom", at);
    const dot = texts(await drawn(page, "scene")).some((t) => t.startsWith("nucleus, drawn"));
    turns.add(dot);
    assert.deepEqual([await page.innerText("#guideTitle"), await chosen(page, "#stages")], dot ? ["Almost nothing here", []] : ["The nucleus", ["Nucleus"]]);
  }
  assert.equal(turns.size, 2);
  await say(page, "#across", "20 fm from top to bottom");

  // Inside: masses of the quarks from PDG 2026, 2.16 MeV for up and 4.70 MeV for down.
  await press(page, "#atoms", "helium");
  for (const [kind, name, three, sum] of [["neutron", "Neutron", "down, down, up", 2 * 4.7 + 2.16], ["proton", "Proton", "up, up, down", 2 * 2.16 + 4.7]]) {
    await press(page, "#nucleons", kind);
    await press(page, "#stages", name);
    await page.waitForTimeout(60);
    await say(page, "#guideTitle", `Inside the ${kind}`);
    await says(page, "#guide", `Three quarks: ${three}.`, `Their own masses add up to ${sum.toFixed(0)} MeV, about ${((100 * sum) / 938.272).toFixed(0)}% of the ${kind}.`, "this is a model");
    assert.deepEqual([await chosen(page, "#stages"), await chosen(page, "#nucleons")], [[name], [kind]]);
  }

  // Every pull. Quarks that stay, and what can be born: [baryon, meson], cheapest first.
  for (const [kind, name, flavour, stay, results] of [
    ["proton", "up", "u", "du", [["proton", "π⁰", "u"], ["neutron", "π⁺", "d"]]],
    ["proton", "down", "d", "uu", [["proton", "π⁰", "d"]]],
    ["neutron", "up", "u", "dd", [["neutron", "π⁰", "u"]]],
    ["neutron", "down", "d", "du", [["neutron", "π⁰", "d"], ["proton", "π⁻", "u"]]],
  ]) {
    await press(page, "#nucleons", kind);
    await press(page, "#flavours", name);
    await page.waitForTimeout(60);
    await say(page, "#guideTitle", "What holds the quarks");
    assert.deepEqual(await chosen(page, "#stages"), ["Quarks"]);
    let all = await drawn(page, "scene");
    const three = quarksIn(all);
    const right = three.reduce((a, b) => (b.at[1] > a.at[1] ? b : a));
    assert.equal(right.at[0], flavour, "the quark to pull is on the right");
    assert.equal(three.filter((d) => d !== right).map((d) => d.at[0]).sort().join(""), stay);
    assert.ok(texts(all).includes("pull →"));
    const before = kind === "proton" ? P_MASS : N_MASS;
    const cost = ([baryon, meson]) => MASS[baryon] + MASS[meson] - before;
    const enough = REST + cost(results[0]) / PULL;
    let list = await numbers(page);
    assert.equal(list["New particles cost"], `${MeV(cost(results[0]))} at least: enough from ${enough.toFixed(2)} fm`);
    assert.equal(list["The string pulls with"], `0.89 GeV per fm, the weight of ${((PULL * 1.602176634e5) / 9.80665 / 1000).toFixed(0)} tonnes`); // 1 GeV per fm is 1.602e5 N
    assert.deepEqual([list["Your energy in the string"], list["The string"], "Born" in list], ["0 GeV", "holds", false]);
    // Before and after there is enough energy.
    for (const at of [enough - 0.02, enough + 0.02]) {
      await slide(page, "#pull", at);
      const now = Number(await page.inputValue("#pull"));
      part(first((await numbers(page))["Your energy in the string"]), 1000 * PULL * (now - REST), 0.006, "energy in the string, MeV");
      await say(page, "#guideTitle", "Your hand pays");
      await says(page, "#guide", at > enough ? `By now it holds enough for new particles: ${results[0][0]} and ${results[0][1]} cost ${MeV(cost(results[0]))}.` : "Let go, and the string pulls the quark home.");
      assert.equal(await page.isVisible("#again"), false);
    }
    // Break it until every result has come.
    const missing = new Set(results.map((r) => r.slice(0, 2).join(" + ")));
    for (let i = 0; i < 40 && missing.size; i++) {
      await slide(page, "#pull", BREAK);
      list = await numbers(page);
      const found = results.find((r) => r.slice(0, 2).join(" + ") === list.Born);
      assert.ok(found, `${kind}, ${name}: born ${list.Born}`);
      if (missing.delete(list.Born)) {
        const energy = PULL * (BREAK - REST);
        assert.deepEqual([list["The string"], list["Your energy in the string"], list["Went into new mass"], list["Went into motion"]], ["broke", MeV(energy), MeV(cost(found)), MeV(energy - cost(found))]);
        const [baryon, meson, born] = found;
        const quark = { u: "up", d: "down" }[born];
        await says(page, "#guide", `Your energy became a new pair: ${quark} and anti-${quark}.`, `You have a ${baryon} and a ${meson}, and still no quark on its own.`);
        assert.equal(await page.isDisabled("#pull"), true);
        await page.waitForTimeout(60);
        all = await drawn(page, "scene");
        const x = (text) => word(all, text).at[1];
        assert.ok(x(baryon) < x(meson), "the hadrons apart, each with its name");
        const five = quarksIn(all).sort((a, b) => a.at[1] - b.at[1]);
        assert.equal(five.length, 5);
        const [antiquark, own] = five.slice(-2);
        assert.deepEqual([antiquark.at[0], own.at[0]], [born, flavour], "the antiquark left with yours");
        const bars = all.filter((d) => d.what === "fillRect" && d.at[3] === 1.5);
        assert.ok(bars.length === 1 && Math.abs(bars[0].at[0] + 4 - antiquark.at[1]) < 1, "a bar over the antiquark only");
        assert.equal(five.slice(0, 3).map((d) => d.at[0]).sort().join(""), [...stay, born].sort().join(""), "the new quark joined the two");
      }
      await page.click("#again");
      assert.equal(await page.isVisible("#again"), false);
      await say(page, "#pullText", "0.84 fm");
    }
    assert.equal(missing.size, 0, `never came: ${[...missing]}`);
  }

  // With a finger on the picture: a short pull goes home when let go, a long one breaks the string.
  await press(page, "#flavours", "up");
  await page.waitForTimeout(60);
  await page.locator("#scene").scrollIntoViewIfNeeded();
  const all = await drawn(page, "scene");
  const own = quarksIn(all).reduce((a, b) => (b.at[1] > a.at[1] ? b : a));
  const box = await page.locator("#scene").boundingBox();
  const start = [box.x + own.at[1], box.y + own.at[2] - 4];
  const fm = box.height / 2 / 1.05; // pixels
  await page.mouse.move(...start);
  await page.mouse.down();
  await page.mouse.move(start[0] + 0.2 * fm, start[1], { steps: 3 });
  close(first(await page.innerText("#pullText")), REST + 0.2, 0.02, "the quark follows the finger");
  await page.mouse.up();
  await atRest(page);
  assert.equal((await numbers(page))["The string"], "holds");
  await page.mouse.move(...start);
  await page.mouse.down();
  await page.mouse.move(start[0] + 0.5 * fm, start[1], { steps: 5 });
  await page.mouse.up();
  await say(page, "#guideTitle", "The string broke");
  await page.waitForTimeout(400);
  await say(page, "#pullText", "1.22 fm"); // a broken string pulls nothing home
}

// ---- Smash particles

const near90 = (e) => 5.31 * (e / 13000) ** 0.206; // arXiv:1509.08734 at 13 TeV, growth of arXiv:1512.06104

// The two beams as drawn: way around, and the half height of what they carry (null: a point).
async function beams(page) {
  const all = await drawn(page, "ring");
  const long = all.filter((d) => d.what === "arc" && d.at[2] > 6);
  return { all, words: texts(all), ways: long.slice(1).map((d) => Boolean(d.at[5])), lines: strokes(all), discs: all.filter((d) => d.what === "ellipse").map((d) => d.at), bars: all.filter((d) => d.what === "fillRect" && d.at[3] === 1.5).map((d) => d.at[0] + 4) };
}
async function event(page) {
  const all = await drawn(page, "event");
  return { all, words: texts(all), tracks: strokes(all).map((s) => s.line) };
}
async function curve(page, [x1, x2], [y1, y2]) {
  const all = await drawn(page, "curve");
  const [X, Y] = [scale(...[x1, x2].map((t) => [t, word(all, t.toLocaleString("en-US")).at[1]])), scale(...[y1, y2].map((t) => [t, word(all, String(t)).at[2] - 4]))];
  const lines = strokes(all).map((s) => ({ ...s, at: (x) => Y.back(yAt(s.points, X.to(x))), peak: Y.back(Math.min(...s.points.map((p) => p[1]))) }));
  const dot = all.find((d) => d.what === "arc");
  return { words: texts(all), lines, you: dot && [X.back(dot.at[0]), Y.back(dot.at[1])] };
}

async function smash(page) {
  const [hadron, b, electron, muon, accent] = await Promise.all(["charged-hadron", "quark", "electron", "muon", "accent"].map((n) => paint(page, n)));
  // Protons at the record of the LHC.
  let list = await numbers(page);
  assert.deepEqual(await chosen(page, "#pairs"), ["proton + proton"]);
  assert.deepEqual([list["Each proton"], list["They meet with"]], ["6.8 TeV", "13.6 TeV"]);
  close(first(list["The proton is"]), 6800 / P_MASS, 1, "flatter than at rest");
  assert.equal(list["Charged particles"], `about ${near90(13600).toFixed(1)} near 90° to the beam`);
  await say(page, "#energyText", "100% of the record");
  let ring = await beams(page);
  assert.ok(ring.words.includes("LHC") && ring.words.includes("26.7 km around"));
  assert.deepEqual(ring.ways, [false, true], "opposite ways around");
  assert.deepEqual(ring.bars, [], "two protons, no bar");
  // Each arc trails behind the head of its beam.
  const heads = ring.all.filter((d) => d.what === "arc" && d.at[2] === 5).map((d) => d.at);
  const arcs = ring.all.filter((d) => d.what === "arc" && d.at[2] > 6).slice(1).map((d) => d.at);
  arcs.forEach(([x, y, r, from, to, back], i) => {
    close(Math.hypot(x + r * Math.cos(to) - heads[i][0], y + r * Math.sin(to) - heads[i][1]), 0, 1e-6, "the head is at the end of the arc");
    assert.equal(to < from, back, "behind, not ahead");
  });
  let shot = await event(page);
  assert.deepEqual(shot.tracks, Array(5).fill(hadron));
  assert.equal(await label(page, "#event"), "A collision seen along the beam: about 5 tracks near 90°.");
  await slide(page, "#energy", 0.5);
  list = await numbers(page);
  assert.deepEqual([list["Each proton"], list["They meet with"], await page.innerText("#energyText")], ["3.4 TeV", "6.8 TeV", "50% of the record"]);
  assert.equal(await page.isVisible("#nuclei"), false);
  assert.deepEqual([await page.isVisible("#stops"), await page.isVisible("#rare"), await page.isVisible("#scan")], [false, false, false]);

  // Electrons on the Z: hep-ex/0509008 gives a mass of 91.1875 GeV, a width of 2.4952 GeV, 41.54 nb, and the shares of its decays.
  await press(page, "#pairs", "electron + positron");
  list = await numbers(page);
  assert.deepEqual([await chosen(page, "#stops"), list["They meet with"], list["Rate of the Z"]], [["On the Z"], "91.2 GeV", "100% of the peak"]);
  assert.equal(list["Charged particles"], "about 20 when quarks come out"); // 17.0 pions, 2.2 kaons, 1.05 protons: PDG 2026, table 53.1
  assert.ok(!Object.keys(list).some((k) => k.endsWith(" is")), "a point cannot be flat");
  await say(page, "#storyTitle", "A clean peak");
  await says(page, "#storyText", "One Z in five turns into neutrinos and leaves nothing to see.");
  ring = await beams(page);
  assert.ok(ring.words.includes("LEP") && !ring.discs.length, "electrons are points");
  await says(page, "#scanNote", "LEP measured 2.984 ± 0.008 kinds: three.", "The peak gets wider and lower.");
  await say(page, "#scanTitle", "Count the kinds of neutrinos");
  // One more kind of neutrino makes the Z wider by a third of 499 MeV, and the peak falls as the square of the width.
  let plot = await curve(page, [88, 96], [0, 50]);
  const peaks = [2, 4, 3].map((n) => 41.54 * (2.4952 / (2.4952 + ((n - 2.984) * 0.499) / 2.984)) ** 2);
  assert.equal(plot.lines.length, 3);
  plot.lines.forEach((line, i) => part(line.peak, peaks[i], 0.01, "height of the peak, nb"));
  assert.equal(plot.lines[2].line, accent, "three kinds are the main line");
  assert.deepEqual(plot.words.filter((t) => t.includes("kinds")), ["2 kinds of neutrino", "4 kinds of neutrino", "3 kinds of neutrino"]);
  close(plot.you[0], 91.1875, 0.1, "you are on the Z"); part(plot.you[1], 41.3, 0.02, "and at the top");
  // Next to the peak: the curve of a resonance whose width grows with s.
  await slide(page, "#energy", 93 / 209);
  const now = 209 * Number(await page.inputValue("#energy"));
  const shape = (s, m = 91.1875, w = 2.4952) => (s * w * w) / ((s - m * m) ** 2 + (s * w / m) ** 2);
  close(first((await numbers(page))["Rate of the Z"]), 100 * shape(now ** 2), 0.5, "rate beside the peak, %");
  plot = await curve(page, [88, 96], [0, 50]);
  part(plot.you[1], 41.4 * shape(now ** 2), 0.03, "your mark is on the curve");
  part(plot.lines[2].at(now), plot.you[1], 0.03, "on the main one");
  await slide(page, "#energy", 91.3 / 209);
  assert.deepEqual(await chosen(page, "#stops"), ["On the Z"], "the slider settles on the Z");
  // Many collisions: every kind of decay as often as measured, and drawn as what it is.
  const kinds = await page.evaluate(() => {
    const seen = {};
    for (let i = 0; i < 1500; i++) {
      document.getElementById("collide").click();
      const kind = document.getElementById("event").getAttribute("aria-label");
      seen[kind] = (seen[kind] ?? 0) + 1;
    }
    return seen;
  });
  const shares = { "nothing: two neutrinos": 0.499, "a pair of electrons": 0.083985, "a pair of muons": 0.083985, "two jets, from two quarks": 1.7444 };
  const sum = Object.values(shares).reduce((s, x) => s + x);
  assert.equal(Object.keys(kinds).length, 4);
  for (const [what, share] of Object.entries(shares)) {
    const q = share / sum;
    close(kinds[`A collision seen along the beam: ${what}.`] / 1500, q, 5 * Math.sqrt((q * (1 - q)) / 1500), what);
    for (let i = 0; !(await label(page, "#event")).includes(what); i++) {
      assert.ok(i < 5000);
      await page.evaluate((w) => { for (let n = 0; n < 200 && !document.getElementById("event").getAttribute("aria-label").includes(w); n++) document.getElementById("collide").click(); }, what);
    }
    shot = await event(page);
    assert.ok(shot.words.includes(what));
    const want = { nothing: [], "a pair of electrons": [electron, electron], "a pair of muons": [muon, muon] }[what.split(":")[0]] ?? Array(20).fill(hadron);
    assert.deepEqual(shot.tracks, want, what);
    if (want.length === 2) assert.equal(shot.words.filter((t) => t === what.slice(10, -1)).length, 2, "each named");
  }
  // Up to pairs of W (PDG 2026: 80.3625 GeV each), and down between the peaks.
  await press(page, "#stops", "Pairs of W");
  assert.equal((await numbers(page))["They meet with"], "165 GeV");
  await say(page, "#storyTitle", "Room for two W");
  await says(page, "#storyText", "From 161 GeV on there is enough energy for a pair of W particles.");
  assert.ok((await curve(page, [88, 96], [0, 50])).words.includes("you are further up →"));
  await press(page, "#stops", "Record");
  assert.equal((await numbers(page))["They meet with"], "209 GeV");
  await slide(page, "#energy", 0.35);
  await say(page, "#storyTitle", "Between the peaks");
  assert.ok((await curve(page, [88, 96], [0, 50])).words.includes("← you are further down"));

  // Protons on antiprotons.
  await press(page, "#pairs", "proton + antiproton");
  list = await numbers(page);
  assert.deepEqual([list["Each particle"], list["They meet with"]], ["980 GeV", "1.96 TeV"]);
  assert.equal(list["A top pair"], `once in ${(58.9 / 7.16e-9 / 1e9).toFixed(0)} billion collisions`); // mb: arXiv:1710.07098; 7.16 pb: PDG 2026
  await says(page, "#storyMore", `They had to be made and collected, 250 billion an hour. That is only ${(25e10 * 1.67262192e-24 * 1e12).toFixed(1)} trillionths of a gram.`); // 25e10 per hour, PDG 2026 table 32.4; mass in g
  ring = await beams(page);
  assert.ok(ring.words.includes("Tevatron") && ring.words.includes("6.28 km around"));
  const letters = ring.all.filter((d) => d.what === "fillText" && d.at[0] === "p").map((d) => d.at[1]);
  assert.deepEqual([letters.length, ring.bars], [2, [Math.max(...letters)]], "one bar, over the antiproton");
  assert.ok(Math.abs(heads[1][0] - heads[0][0]) > 1);
  await press(page, "#rare", "With a top pair");
  await say(page, "#storyTitle", "The last quark");
  await says(page, "#storyText", "In 1995 two teams at the Tevatron, CDF and D0, found the top this way."); // arXiv:hep-ex/9503002 and 9503003
  await says(page, "#storyMore", "At the Tevatron 85% of the pairs came from a quark meeting an antiquark. At the LHC about 90% come from two gluons."); // PDG 2026, top quark
  const leptons = new Set();
  for (let i = 0; i < 40 && leptons.size < 2; i++) {
    await page.click("#collide");
    shot = await event(page);
    const [, which] = (await label(page, "#event")).match(/top pair: (electron|muon) \+ 4 jets/);
    leptons.add(which);
    const count = (c) => shot.tracks.filter((t) => t === c).length;
    assert.deepEqual([count({ electron, muon }[which]), count(b), count(hadron), shot.tracks.length], [1, 12, 12, 25], "one lepton, two jets of b, two of light quarks");
    assert.ok(shot.words.includes(which));
  }
  assert.equal(leptons.size, 2);
  await press(page, "#rare", "Ordinary");
  await say(page, "#storyTitle", "Matter meets antimatter");
  await slide(page, "#energy", 0.6);
  assert.ok(!("A top pair" in (await numbers(page))), "known at the top energy only");

  // Muons, a plan of 5 TeV on 5 TeV in a ring of 10 km.
  await press(page, "#pairs", "muon + antimuon");
  list = await numbers(page);
  const life = (5000 / MU_MASS) * MU_LIFE;
  const turns = (life * LIGHT) / 10000;
  assert.equal(list["Mean life of a muon"], `2.2 μs at rest, ${(1000 * life).toFixed(0)} ms here`);
  part(first(list["Turns in that time"]), turns, 0.001, "turns");
  await say(page, "#energyText", "100% of the plan");
  const lighter = MU_MASS / E_MASS;
  await says(page, "#storyText", "Nobody has built this ring yet.", `it is ${lighter.toFixed(0)} times heavier and radiates ${(lighter ** 4 / 1e9).toFixed(1)} billion times less in the same bend`, `our clock gives them ${(1000 * life).toFixed(0)} ms, enough for about ${list["Turns in that time"]} turns.`);
  await says(page, "#storyMore", "The plan is about ten million Higgs particles"); // arXiv:2303.08533
  assert.deepEqual((await event(page)).tracks, Array(16).fill(b), "a Higgs, two jets of b");
  plot = await curve(page, [2000, 8000], [0, 100]);
  part(plot.lines[1].at(turns), 100 / Math.E, 0.03, "muons left after one mean life, %");
  part(plot.lines[1].at(2 * turns), 100 / Math.E ** 2, 0.05, "after two");
  close(plot.lines[0].at(500), 0, 0.5, "at rest they would be gone");
  assert.ok(plot.words.includes("at 5 TeV") && !plot.you);
  await say(page, "#scanTitle", "How long the beam lasts");
  assert.equal(await page.locator("#scanSources a").count(), 2);
  await slide(page, "#energy", 0.5);
  part(first((await numbers(page))["Turns in that time"]), turns / 2, 0.001, "half the energy, half the turns");

  // An electron as a probe: HERA, 27.5 GeV on 920 GeV.
  await press(page, "#pairs", "electron + proton");
  list = await numbers(page);
  const meet = 2 * Math.sqrt(27.5 * 920);
  const finest = 1.973269804e-16 / meet; // ħc in GeV m
  assert.deepEqual([list["The electron"], list["The proton"], list["They meet with"], list["Finest detail"]], ["27.5 GeV", "920 GeV", `${meet.toFixed(0)} GeV`, `${(finest * 1e19).toFixed(1)} × 10⁻¹⁹ m`]);
  assert.equal(list["The proton is"], `${(920 / P_MASS).toFixed(0)} times flatter than at rest`);
  assert.ok(!("The electron is" in list) && !("Charged particles" in list));
  part(first((await page.innerText("#storyText")).split("m here,")[1]), (REST * 1e-15) / finest, 0.002, "times smaller than the proton");
  shot = await event(page);
  assert.deepEqual([shot.tracks[0], shot.tracks.length, new Set(shot.tracks.slice(1)).size, shot.tracks[1]], [electron, 9, 1, hadron]);
  ring = await beams(page);
  assert.ok(ring.words.includes("HERA") && ring.words.includes("6.34 km around") && ring.discs.length === 1);

  // Lead: 82 charges hold 208 nucleons.
  await press(page, "#pairs", "lead + lead");
  list = await numbers(page);
  const each = (6.8 * 82) / 208;
  assert.equal(list["Each lead nucleus"], `${(6.8 * 82).toFixed(0)} TeV, or ${each.toFixed(2)} TeV per nucleon`);
  assert.deepEqual([list["Two nucleons meet with"], list["All together"]], [`${(2 * each).toFixed(2)} TeV`, `${((2 * 6.8 * 82) / 1000).toFixed(2)} PeV`]);
  part(first(list["The lead nucleus is"]), (1000 * each) / 0.93149410372, 0.001, "how flat the lead is");
  const many = 1943 * ((2 * each) / 5.02) ** 0.31; // arXiv:1512.06104
  part(first(list["Charged particles"]), many, 0.005, "charged particles in lead");
  assert.match(list["Charged particles"], /head-on$/);
  await says(page, "#storyText", `About ${((2 * 1943) / 10.1).toFixed(0)} of the ${2 * 208} protons and neutrons hit at once`, `about ${(Math.round(many / 10) * 10).toLocaleString("en-US")} charged particles`);
  await says(page, "#storyMore", "measured at 2.76 TeV: about 304 ± 58 MeV", `or ${((0.304 * 1.602176634e-10) / 1.380649e-23 / 1e12).toFixed(1)} trillion degrees`); // arXiv:1409.3363, and kT = E
  assert.equal(await page.isVisible("#nuclei"), true);
  shot = await event(page);
  close(shot.tracks.length, many, 6, "as many tracks as counted");
  const lead = (await beams(page)).discs;
  assert.equal(lead.length, 2);

  // Oxygen: 8 charges for 16 nucleons.
  await press(page, "#pairs", "proton + oxygen");
  list = await numbers(page);
  const pair = 2 * Math.sqrt(6.8 * 3.4);
  assert.deepEqual([list["The proton"], list["The oxygen nucleus"], list["Two nucleons meet with"], list["All together"]], ["6.8 TeV", "54.4 TeV, or 3.4 TeV per nucleon", `${pair.toFixed(2)} TeV`, `${(4 * pair).toFixed(1)} TeV`]);
  assert.equal(list["Same as from space"], `${(pair ** 2 / (2 * P_MASS)).toFixed(1)} PeV`); // s / 2m: TeV² over GeV is PeV
  await says(page, "#storyText", `as hard as a cosmic proton of ${(pair ** 2 / (2 * P_MASS)).toFixed(1)} PeV hitting oxygen at rest`);
  const hit = 1 + (16 * 67.6) / 396; // the proton and those it meets: arXiv:1710.07098 and arXiv:2604.05512, mb
  assert.equal(list["Charged particles"], `about ${((hit / 2) * near90(1000 * pair)).toFixed(1)} near 90° to the beam, our estimate`);
  ring = await beams(page);
  part(ring.discs[1][3] / ring.discs[0][3], Math.cbrt(16), 1e-6, "oxygen beside a proton");
  part(lead[0][3] / ring.discs[0][3], Math.cbrt(208), 1e-6, "lead beside a proton");
  for (const box of ["#badge", "#storySources"]) assert.ok(await page.locator(`${box} .sources a`).count() >= 1, `${box} names its sources`);
}

export const MACHINE_PLAYS = [
  { name: "Build a collider: real rings, what shrinks, and why a ring fails", page: "collider.html", play: collider },
  { name: "Pull a quark: from the atom to the string that breaks", page: "quarks.html", play: quarks },
  { name: "Smash particles: what each pair of beams gives", page: "beams.html", play: smash },
];
