// Plays the levels like a student and compares what the page says and draws with physics and with published numbers.
// Used by check_pages.js. Published numbers are typed here from their sources, not taken from the code of the lab.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PDG } from "../src/data/pdg.js";
import { parseEvents, select } from "../src/physics/peak.js";
import { weigh } from "../src/physics/record.js";

export const close = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a}, expected ${b}`);
export const press = (page, box, name) => page.locator(box).getByRole("button", { name, exact: true }).click();
export const slide = (page, id, value) => page.locator(id).evaluate((el, v) => { el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); }, value);
const title = (page) => page.innerText("#storyTitle");

// Runs in the page before its own code: notes what is drawn on each canvas since it was last wiped.
export function recordDrawings() {
  const proto = CanvasRenderingContext2D.prototype;
  for (const what of ["clearRect", "fillRect", "fillText", "arc", "beginPath", "moveTo", "lineTo", "fill", "stroke", "ellipse"]) {
    const real = proto[what];
    proto[what] = function (...at) {
      if (what === "clearRect") this.canvas.drawn = [];
      this.canvas.drawn?.push({ what, at, fill: this.fillStyle, line: this.strokeStyle });
      return real.apply(this, at);
    };
  }
}
export async function drawn(page, id) {
  await page.waitForTimeout(80); // the next frame
  return page.evaluate((name) => document.getElementById(name).drawn, id);
}
export const texts = (drawing) => drawing.filter((d) => d.what === "fillText").map((d) => d.at[0]);

// The list of numbers as { name: text }.
export const numbers = (page) => page.locator("#numbers").evaluate((dl) => Object.fromEntries([...dl.querySelectorAll("dt")].map((dt) => [dt.textContent, dt.nextElementSibling.textContent])));

async function build(page, quarks, aligned = false) {
  await page.click("#empty");
  for (const q of quarks) await page.locator(q === q.toLowerCase() ? "#quarks button" : "#antiquarks button").nth("udscb".indexOf(q.toLowerCase())).click();
  if (quarks.length === 2 || quarks.length === 3) await page.locator("#spins button").nth(aligned ? 1 : 0).click();
}

// The quarks in the bag as drawn: colour of each, filled or a ring, and whether its arrow points up.
async function bag(page) {
  const all = await drawn(page, "bag");
  const quarks = [];
  const arrows = [];
  all.forEach((d, i) => {
    const next = all.slice(i + 1, i + 3);
    if (d.what === "arc" && next[0]?.what === "fill") quarks.push({ inside: next[0].fill, edge: next[1].line });
    if (d.what === "beginPath" && next[0]?.what === "moveTo" && next[1]?.what === "lineTo" && next[0].at[0] === next[1].at[0] && all[i + 3]?.what === "moveTo" && all[i + 4]?.what === "lineTo" && all[i + 5]?.what === "lineTo") arrows.push(next[1].at[1] < next[0].at[1]);
  });
  return { quarks, arrows };
}

async function hadrons(page) {
  // PDG 2026: charge, mass and life as printed there.
  for (const [quarks, aligned, sign, name, charge, spin, mass, life] of [
    ["uud", false, "p", "Proton, p", "+1", "½", "938.27208943 ± 0.00000029 MeV", "never seen to decay"],
    ["udd", false, "n", "Neutron, n", "0", "½", "939.56542", "lives 878 s"],
    ["uD", false, "π⁺", "Pion, π⁺", "+1", "0", "139.57039 ± 0.00018 MeV", "lives 26 ns"],
    ["uuu", true, "Δ⁺⁺", "Delta with charge 2, Δ⁺⁺", "+2", "3/2", "about 1,232 MeV", ""],
    ["sss", true, "Ω⁻", "Omega minus, Ω⁻", "−1", "3/2", "1672.45", "lives 82.1 ps"],
    ["ucc", false, "Ξcc⁺⁺", "Doubly charmed xi, Ξcc⁺⁺", "+2", "½, as expected; not measured yet", "3621.6 ± 0.4 MeV", "lives 256 fs"],
    ["UUD", false, "Anti-p", "Anti-proton", "−1", "½", "938.27208943", "never seen to decay"],
  ]) {
    await build(page, quarks, aligned);
    const list = await numbers(page);
    assert.equal(await title(page), name);
    assert.deepEqual([list.Charge, list.Spin], [charge, spin], name);
    assert.ok(list[sign].startsWith(mass) && list[sign].endsWith(life), `${name}: ${list[sign]}`);
  }
  // The other spin of the same quarks, the names of antiquarks, and taking one quark out.
  await build(page, "uud");
  // arXiv:1408.5877: three quarks of 363 MeV, and 50 MeV for each pair of spins: -3 times in a proton, +3 times in a delta.
  assert.equal((await numbers(page))["In the model"], "quarks 1,089 MeV, spins −150 MeV");
  assert.match(await page.innerText("#storyMore"), /make delta plus \(about 1,232 MeV\)/);
  await build(page, "uud", true);
  assert.equal((await numbers(page))["In the model"], "quarks 1,089 MeV, spins +150 MeV");
  assert.match(await page.innerText("#storyMore"), /make proton \(938\.27/);
  await build(page, "uD");
  assert.equal((await numbers(page)).Quarks, "u d\u0304");
  assert.deepEqual(texts(await drawn(page, "bag")), ["u", "d\u0304"]);
  await build(page, "uds");
  await page.locator("#inside button").nth(1).click();
  assert.equal((await numbers(page)).Quarks, "u s");
  await build(page, "uudcC");
  assert.equal(await page.locator("#quarks button:enabled, #antiquarks button:enabled").count(), 0, "five quarks fill the bag");
  // Colour: what is left over, and what would cancel it.
  for (const [quarks, advice] of [["u", "Add an antiquark, or two more quarks."], ["uu", "Add one quark, or two antiquarks."], ["U", "Add one quark, or two antiquarks."]]) {
    await build(page, quarks);
    assert.match(await title(page), /^Not allowed/);
    assert.equal(await page.innerText("#storyMore"), advice, quarks);
  }
  await build(page, "uuu");
  assert.equal(await title(page), "Not with these spins");
  // The drawing: three colours in a baryon, colour and its own anticolour in a meson, arrows as the spins say.
  await build(page, "uud");
  let seen = await bag(page);
  assert.equal(seen.quarks.length, 3);
  assert.equal(new Set(seen.quarks.map((q) => q.inside)).size, 3, "a baryon has all three colours");
  assert.deepEqual(seen.arrows.filter(Boolean).length, 2, "spin ½: two arrows up, one down");
  await build(page, "uud", true);
  assert.deepEqual((await bag(page)).arrows, [true, true, true], "spin 3/2: all arrows the same way");
  await build(page, "uD");
  seen = await bag(page);
  assert.equal(seen.quarks[0].inside, seen.quarks[1].edge, "an antiquark takes away the colour of the quark");
  assert.notEqual(seen.quarks[0].inside, seen.quarks[1].inside, "an antiquark is a ring");
  assert.deepEqual([...seen.arrows].sort(), [false, true]);
  // The bars of the proton: PDG 2026 gives 2.16 and 4.70 MeV for u and d, the model 939 MeV, PDG 938 MeV.
  await build(page, "uud");
  const bars = await drawn(page, "masses");
  assert.deepEqual(texts(bars), ["Quarks alone (PDG)", "9.02 MeV", "Model", "939 MeV", "Measured", "938 MeV"]);
  const long = bars.filter((d) => d.what === "fillRect").map((d) => d.at[2]);
  close(long[1] / long[2], 939 / 938.3, 0.005, "bars of the model and of the measurement");
  assert.ok(long[0] < 0.02 * long[2], "the quarks alone are a sliver");
  // A task counts only when it is solved.
  await press(page, "#tasks", "Neutron");
  await build(page, "uud");
  assert.ok(!(await page.innerText("#ask")).includes("Done!"));
  await build(page, "udd");
  assert.match(await page.innerText("#ask"), /Done!$/);
}

const NAMES = ["Electron e⁻", "Positron e⁺", "Muon μ⁻", "Antimuon μ⁺", "Proton"];
const cm = (text) => Number(text.replace(",", ""));

// The two points on the map stand where the numbers beside them say. Both axes are logarithmic; their labels give the scale.
async function map(page) {
  const all = await drawn(page, "map");
  const label = (text) => all.find((d) => d.what === "fillText" && d.at[0] === text).at;
  const between = (value, [a, x], [b, y]) => x + ((y - x) * Math.log(value / a)) / Math.log(b / a);
  const points = all.filter((d) => d.what === "arc").map((d) => d.at);
  const rows = await page.locator("#numbers dd").allInnerTexts();
  assert.equal(points.length, 2);
  for (const [i, [x, y]] of points.entries()) {
    const momentum = cm(rows[2 * i].match(/momentum ([\d.,]+)/)[1]);
    const [drops, density, error] = rows[2 * i + 1].match(/^([\d.,]+), or ([\d.]+) ± ([\d.]+)/).slice(1).map(cm);
    close(error, Math.max(0.1, density / Math.sqrt(drops)), 0.06, "counting error of the drops");
    if (momentum < 950) close(x, between(momentum, [50, label("50")[1]], [200, label("200")[1]]), 5, "momentum on the map");
    close(y, between(density, [1, label("1")[2] - 4], [10, label("10")[2] - 4]), 5, "drops on the map");
  }
}

// How many times heavier than an electron, PDG 2026: 105.658 and 938.272 over 0.510999 MeV.
const PROOF = { "Electron e⁻": "It is light", "Positron e⁺": "It is light", "Muon μ⁻": "It is 207 times heavier", "Antimuon μ⁺": "It is 207 times heavier", Proton: "It is 1,836 times heavier" };

async function chamber(page) {
  let [tried, right] = [0, 0];
  const ways = new Set();
  const kinds = new Set();
  for (let round = 0; round < 40 && (round < 6 || ways.size < 2 || kinds.size < 3 || !right || right === tried); round++) {
    await page.click("#fresh");
    // The label for screen readers names the true bends. The tighter one comes after the lead, because the lead slows the particle down.
    const bends = (await page.getAttribute("#chamber", "aria-label")).match(/bend: ([\d.,]+) cm above the lead, ([\d.,]+) cm below/).slice(1).map(cm);
    const [way, wrong] = bends[0] < bends[1] ? ["Up", "Down"] : ["Down", "Up"];
    await press(page, "#ways", wrong);
    assert.equal(await title(page), "Not that way");
    await press(page, "#ways", way);
    assert.equal(await title(page), "Now the charge");
    for (const [i, half] of ["Above the lead", "Below the lead"].entries()) {
      await press(page, "#halves", half);
      await slide(page, "#bend", Math.log(bends[i] / 3) / Math.log(500 / 3)); // the slider runs from 3 cm to 5 m in the logarithm
      if (round > 5) continue;
      // The red circle lies on the drops of its half. The chamber is 30 cm wide.
      const all = await drawn(page, "chamber");
      const arcs = all.filter((d) => d.what === "arc").map((d) => d.at);
      const [x, y, size] = arcs[0]; // the wall comes first
      const circle = arcs[1];
      close(all.findLast((d) => d.what === "fillRect").at[2] / size, 5 / 15, 0.01, "the bar of 5 cm");
      const drops = arcs.slice(2, -1).filter((d) => (i ? d[1] > y : d[1] < y));
      assert.ok(drops.length > 30, `${drops.length} drops`);
      const off = drops.map((d) => Math.abs(Math.hypot(d[0] - circle[0], d[1] - circle[1]) - circle[2]) * 15 / size);
      assert.ok(off.reduce((a, b) => a + b) / off.length < 0.35, `${half}: the circle is ${off.reduce((a, b) => a + b) / off.length} cm off the drops, wall at ${x}`);
    }
    // p = 0.3 B R: 3 MeV for each tesla and centimetre.
    const read = Object.values(await numbers(page))[0].match(/^radius ([\d.,]+) cm, so momentum ([\d.,]+) MeV$/).slice(1).map(cm);
    const field = parseFloat(await page.innerText("#fieldText"));
    close(read[1] / (3 * field * read[0]), 1, 0.06, "momentum from the bend");
    await map(page);
    let kind;
    const reasons = {};
    for (const [n, name] of NAMES.entries()) {
      await press(page, "#names", name);
      if ((await title(page)).startsWith("Yes")) { kind = name; right += n ? 0 : 1; break; }
      reasons[name] = await title(page);
    }
    tried++;
    assert.ok(kind, "one of the five names is right");
    const positive = (name) => name === "Proton" || name.endsWith("⁺");
    for (const [name, reason] of Object.entries(reasons)) assert.equal(reason, positive(name) === positive(kind) ? "The drops do not fit" : "The charge does not fit", `${name} for ${kind}`);
    assert.ok((await page.innerText("#storyText")).startsWith(PROOF[kind]), kind);
    ways.add(way);
    kinds.add(kind);
    assert.match(await page.getAttribute("#chamber", "aria-label"), new RegExp(`flying ${way.toLowerCase()}\\.$`));
    assert.equal(await page.innerText("#score"), `Named at the first try: ${right} of ${tried}`);
    if (round === 2) await slide(page, "#field", 2); // the next tracks fly in a stronger magnet
  }
  assert.ok(ways.size === 2 && kinds.size >= 3 && right && right < tried, "both ways, several kinds, right and wrong first tries were seen");
}

// The published mass, PDG 2026, and both ratios as the page should work them out.
async function verdict(page, uncertainty) {
  const text = await page.innerText("#verdict");
  const [, known, mine, plus, off, side, times, counting] = text.match(/^Published: ([\d.]+) ± 0\.0020 GeV\. Yours: ([\d.]+) ± ([\d.]+) GeV\. You are ([\d.]+) GeV (\w+): ([\d.]+) times your uncertainty, and ([\d.]+) times the counting error alone/);
  const error = Number(await page.locator("#rows tr:has(button[aria-pressed=true]) td:nth-child(6)").innerText());
  assert.equal(known, "91.1879");
  assert.equal(Number(plus), uncertainty);
  const gap = Math.abs(mine - known);
  assert.equal(side, mine < known ? "below" : "above");
  close(Number(off), gap, 0.011, "the gap");
  close(Number(times), gap / uncertainty, 0.1, "the gap in units of the uncertainty");
  close(Number(counting) * error / gap, 1, 0.04, "the gap in units of the counting error");
  assert.ok(text.includes(gap / uncertainty > 2 ? "does not cover the gap" : "covers the gap"), text);
}

async function studyTask(page) {
  await page.fill("#from", "86");
  await page.fill("#to", "96");
  assert.equal(await page.isEnabled("#write"), false, "no row before the predictions");
  const [left, middle, right] = (await drawn(page, "chart")).filter((d) => d.what === "fillRect").slice(0, 3).sort((a, b) => a.at[0] - b.at[0]).map((d) => [d.at[0], d.at[0] + d.at[2]]);
  close(left[1], middle[0], 0.5, "the left strip touches the window");
  close(right[0], middle[1], 0.5, "the right strip touches the window");
  for (const strip of [left, right]) close(strip[1] - strip[0], middle[1] - middle[0], 0.5, "a strip is as wide as the window");
  await press(page, "#counting", "get 10 times smaller");
  await press(page, "#shift", "no, hardly");
  await page.click("#write");
  await press(page, "#sizes", "10,000");
  await page.click("#write");
  await press(page, "#leptons", "electrons");
  await page.waitForFunction(() => !document.querySelector("#write").disabled);
  assert.equal(await page.isEnabled("#reveal"), false, "no published value before the student commits");
  await page.click("#write");
  // The rows hold what the cuts named on the page and the tested measurement give.
  for (const [i, [file, lepton, n]] of [["Zmumu", "mu", 1000], ["Zmumu", "mu", 10000], ["Zee", "e", 10000]].entries()) {
    const events = parseEvents(readFileSync(new URL(`../data/cms-545/${file}.csv`, import.meta.url), "utf8"), PDG.particles[lepton].mass.value).slice(0, n);
    const { mass, counting, shift } = weigh(select(events, { charges: "opposite", alone: true }).map((e) => e.mass), [86, 96], [60, 120]);
    assert.deepEqual((await page.locator(`#rows tr:nth-child(${i + 1}) td`).allInnerTexts()).slice(4, 7), [mass.toFixed(2), counting.toFixed(3), shift.toFixed(2)]);
  }
  assert.deepEqual(await page.locator("#rows td:nth-child(8)").allInnerTexts(), ["first row", "events", "particles"]);
  const [few, many] = (await page.locator("#rows td:nth-child(6)").allInnerTexts()).map(Number);
  assert.ok(few > 2.6 * many, `ten times more events shrink the counting error: ${few} to ${many}`);
  assert.equal(await page.locator("#counting button:enabled").count(), 0, "the predictions are fixed");
  await page.locator("#rows tr:nth-child(2) button").first().click();
  assert.ok(!(await page.innerText("main")).includes("91.1879"), "the published value stays hidden");
  await page.fill("#error", "0.25");
  await page.fill("#note1", "<b>rows 1 and 2</b>");
  await page.click("#reveal");
  await verdict(page, 0.25);
  await page.click("#write");
  await page.reload({ waitUntil: "networkidle" });
  assert.equal(await page.locator("#rows tr").count(), 4, "the sheet survives a reload");
  assert.match(await page.innerText("#rows tr:last-child td"), /\*/);
  assert.equal(await page.inputValue("#note1"), "<b>rows 1 and 2</b>");
  const [file] = await Promise.all([page.waitForEvent("download"), page.click("#save")]);
  assert.equal(file.suggestedFilename(), "mass-of-the-z.csv");
  await page.click("#again");
  await page.click("#again");
  assert.equal(await page.locator("#rows tr").count(), 0);
  // Once more with a tiny uncertainty: the other verdict.
  await page.fill("#from", "86");
  await page.fill("#to", "96");
  await press(page, "#counting", "stay the same");
  await press(page, "#shift", "yes, just as much");
  for (let i = 0; i < 4; i++) await page.click("#write");
  await page.locator("#rows tr:nth-child(3) button").first().click();
  await page.locator("#rows tr:nth-child(1) button").last().click();
  assert.match(await page.innerText("#chosen"), /from row 2\.$/, "the answer stays the same row when one above it goes");
  await page.fill("#error", "0.05");
  await page.click("#reveal");
  await verdict(page, 0.05);
}

async function guide(page) {
  const box = page.locator("#how");
  assert.ok(!await box.isVisible(), "the guide waits until it is asked for");
  await page.click("#howButton");
  const pages = await box.locator("a").evaluateAll((links) => links.map((a) => a.getAttribute("href")));
  const menu = await page.locator("nav a:not([aria-current])").evaluateAll((links) => links.map((a) => a.getAttribute("href")));
  assert.deepEqual(pages.sort(), menu.sort(), "the guide names every other page");
  await box.getByRole("button", { name: "Close" }).click();
  assert.ok(!await box.isVisible(), "the guide closes");
  await page.goto(new URL("?how", page.url()).href, { waitUntil: "networkidle" });
  assert.ok(await box.isVisible(), "?how opens the guide");
  assert.ok(await box.evaluate((el) => el.scrollWidth <= el.clientWidth), "the guide fits the screen");
  await page.keyboard.press("Escape");
  // The first experiment, as the guide tells it.
  await page.getByLabel("Show neutrinos").uncheck();
  await page.locator("#table button").filter({ hasText: "Z boson" }).click();
  for (let i = 0; i < 150 && !(await page.innerText("#outcome")).includes("Z → neutrinos"); i++) await page.click("#again");
  assert.match(await page.innerText("#outcome"), /Z → neutrinos: invisible/, "sooner or later a Z leaves nothing");
  for (let i = 0; i < 20; i++) await page.click("#hundred");
  const [, mine, published] = await page.locator("#tally tr", { hasText: "neutrinos: invisible" }).locator("td").allInnerTexts();
  close(parseFloat(published), 20, 0.1, "published share of invisible Z decays, PDG 2026");
  close(parseFloat(mine), 20, 4.5, "share in 2,000 drops"); // five standard deviations
}

export const PLAYS = [
  { name: "the guide opens, leads everywhere, and its first experiment works", page: "index.html", play: guide },
  { name: "hadrons: what the page says and draws is what PDG and the rules say", page: "hadrons.html", play: hadrons },
  { name: "chamber: direction, bend, momentum and score are right on many tracks", page: "chamber.html", play: chamber },
  { name: "the study task can be done from the first question to the sheet", page: "task-z.html", play: studyTask },
];
