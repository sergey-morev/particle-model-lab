// Plays the study task Three tracks like a student. The particle is worked out here once more from the drawing and the
// numbers on the page: the side to which the drops bend gives the charge, momentum and drops give the mass. Used by check_pages.js.
import assert from "node:assert/strict";
import { close, drawn, press, slide, texts } from "./plays.js";
import { says } from "./plays-events.js";

const HALVES = ["Above the lead", "Below the lead"];
const NAMES = { "e-1": "electron e⁻", e1: "positron e⁺", "mu-1": "muon μ⁻", mu1: "antimuon μ⁺", p1: "proton" };
const COLOUR = { muon: "#1b7f3b", arrow: "#0b7261" }; // the light theme
const setting = (r) => Math.log(r / 3) / Math.log(500 / 3); // the slider runs from 3 cm to 5 m in the logarithm
const number = (text) => Number(text.replaceAll(",", ""));
const cells = (page, n) => page.locator(`#rows tr:nth-child(${n}) td`).allInnerTexts();
const label = (page) => page.getAttribute("#chamber", "aria-label");

// Starts a sheet with known dice, so that the play meets the same tracks every time.
async function start(page, seed) {
  await page.evaluate((s) => localStorage.setItem("pml-task-track", JSON.stringify({ rows: [], seed: s, drafts: [{}, {}, {}] })), seed);
  await page.reload({ waitUntil: "networkidle" });
}

const flight = async (page) => (await drawn(page, "chamber")).some((d) => d.what === "fill" && d.fill === COLOUR.arrow);

// Sets both circles on both halves. off: the share of the radius to each side; shift moves both circles.
async function measure(page, off, shift = 1) {
  const bends = (await label(page)).match(/bend: ([\d.,]+) cm above the lead, ([\d.,]+) cm below/).slice(1).map(number);
  for (const [i, half] of HALVES.entries()) {
    await press(page, "#halves", half);
    await slide(page, "#wide", setting(bends[i] * shift * (1 + off)));
    await slide(page, "#tight", setting(bends[i] * shift * (1 - off)));
  }
  return bends;
}

// The particle, from what is to be seen: the drops as drawn, the bends, the field and the counted drops.
async function readTrack(page, bends) {
  const arcs = (await drawn(page, "chamber")).filter((d) => d.what === "arc").map((d) => d.at);
  const [x, y, size] = arcs[0]; // the wall, then the two circles, then the drops
  const drops = arcs.slice(3, -1);
  const up = bends[0] < bends[1]; // the tighter bend comes after the lead
  // Positive turns clockwise, for the field points at the reader: flying up, the centre of its circle lies to the right.
  const near = drops.filter((d) => d[1] > y).sort((a, b) => a[1] - b[1]).slice(0, 10);
  const right = arcs[1][0] > near.reduce((sum, d) => sum + d[0], 0) / near.length;
  const text = await page.innerText("#result");
  const density = [...text.matchAll(/drops ([\d.]+) ±/g)].map((m) => Number(m[1]));
  const field = Number((await page.innerText("#setName")).match(/field of ([\d.]+) T/)[1]);
  const p = bends.map((r) => 3 * field * r); // p = 0.3 B R
  const family = Math.max(...p) > 300 ? "p" : (density[0] + density[1]) / 2 > 1.5 ? "mu" : "e";
  return { up, field, p, density, text, circles: arcs.slice(1, 3), drops, wall: { x, y, size }, name: NAMES[`${family}${right === up ? 1 : -1}`] };
}

async function checkPictures(page, bends, seen) {
  // The two red circles hold the drops of the lower half between them; the chamber is 30 cm wide.
  const scale = 15 / seen.wall.size;
  const radii = seen.circles.map((c) => c[2] * scale);
  close(radii[0] / bends[1], 0.96, 0.01, "tightest circle");
  close(radii[1] / bends[1], 1.04, 0.01, "widest circle");
  const lower = seen.drops.filter((d) => d[1] > seen.wall.y);
  const off = lower.map((d) => Math.min(...seen.circles.map((c) => Math.abs(Math.hypot(d[0] - c[0], d[1] - c[1]) - c[2]))) * scale);
  assert.ok(off.reduce((a, b) => a + b) / off.length < 0.35, "the circles lie on the drops");
  // The points on the map stand where the numbers say.
  const map = await drawn(page, "map");
  const at = (text) => map.find((d) => d.what === "fillText" && d.at[0] === text).at;
  const X = (p) => at("50")[1] + ((at("200")[1] - at("50")[1]) * Math.log(p / 50)) / Math.log(4);
  const Y = (n) => at("1")[2] - 4 + ((at("10")[2] - at("1")[2]) * Math.log(n)) / Math.log(10);
  const points = map.filter((d) => d.what === "arc").map((d) => d.at);
  // The green curve against the PDG 2026 table for muons in air: losses below 0.05 MeV at 47.04 and 100.3 MeV, in MeV cm2/g,
  // over the smallest one, 1.43, which lies between the rows of 176.4 MeV (1.669) and 596.4 MeV (1.442).
  const muon = map.filter((d) => d.what === "lineTo" && d.line === COLOUR.muon).map((d) => d.at);
  for (const [p, loss] of [[47.04, 6.453], [100.3, 2.451]]) {
    const [, h] = muon.reduce((best, d) => (Math.abs(d[0] - X(p)) < Math.abs(best[0] - X(p)) ? d : best));
    close(h, Y(loss / 1.43), 5, `curve of the muon at ${p} MeV`);
  }
  const bars = map.filter((d) => d.what === "fillRect" && d.at[3] === 2 && d.at[2] < 60).map((d) => d.at);
  assert.deepEqual([points.length, bars.length], [2, 2]);
  assert.ok(["above", "below", "e", "μ", "p"].every((name) => texts(map).includes(name)));
  for (const [i, [x, y]] of points.entries()) {
    if (seen.p[i] > 900) continue; // beyond the edge of the map
    close(x, X(seen.p[i]), 4, "momentum on the map");
    close(y, Y(seen.density[i]), 6, "drops on the map");
    close(bars[i][2], X(seen.p[i] * 1.04) - X(seen.p[i] * 0.96), 2, "the space between the circles on the map");
  }
}

async function trackTask(page) {
  await start(page, SEEDS[0]);
  const [, below] = await measure(page, 0.04);
  close(Number(await page.inputValue("#tight")), setting(below * 0.96), 0.004, "slider of the tightest circle");
  close(Number(await page.inputValue("#wide")), setting(below * 1.04), 0.004, "slider of the widest circle");
  await says(page, "main", "a positive particle turns clockwise on its way", "The field points at you", "with less energy a particle bends more");
  assert.match(await page.innerText("#writeNote"), /answer both questions/);
  assert.equal(await page.isEnabled("#write"), false);
  await press(page, "#alike", "momentum");
  await press(page, "#twin", "yes");
  // One circle is not enough, and the tightest pushes the widest along.
  await slide(page, "#wide", 0.3);
  await slide(page, "#tight", 0.6);
  assert.equal(await page.innerText("#tightText"), await page.innerText("#wideText"));
  assert.match(await page.innerText("#writeNote"), /No fit is exact/);

  const answers = [];
  for (let n = 1; n <= 3; n++) {
    assert.equal(await page.locator("#tracks [aria-pressed=true]").innerText(), `Track ${n}`, "the next track comes by itself");
    const bends = await measure(page, 0.04);
    const seen = await readTrack(page, bends);
    await checkPictures(page, bends, seen);
    const told = [...seen.text.matchAll(/p = 3 × ([\d.]+) T × ([\d.,]+) to ([\d.,]+) cm = ([\d.,]+) to ([\d.,]+) MeV/g)].map((m) => m.slice(1).map(number));
    assert.equal(told.length, 2);
    for (const [i, [field, tight, wide, from, to]] of told.entries()) {
      assert.equal(field, seen.field);
      close(tight / bends[i], 0.96, 0.01, "tightest");
      close(wide / bends[i], 1.04, 0.01, "widest");
      close(from / (3 * field * tight), 1, 0.06, "momentum");
      close(to / (3 * field * wide), 1, 0.06, "momentum");
    }
    const overlap = Math.max(...bends) * 0.96 < Math.min(...bends) * 1.04;
    const way = overlap ? "cannot tell" : seen.up ? "up" : "down";
    assert.match(await page.innerText("#writeNote"), /which way it flew/);
    await press(page, "#way", way);
    assert.match(await page.innerText("#writeNote"), /Name the particle/);
    await press(page, "#name", seen.name);
    await page.click("#write");
    const row = await cells(page, n);
    assert.deepEqual([row[0], row[1], row[8], row[9]], [String(n), String(seen.field), way, seen.name]);
    for (const i of [0, 1]) {
      close(number(row[4 + i]) / seen.p[i], 1, 0.06, "momentum in the table");
      close(Number(row[6 + i]), seen.density[i], 0.01, "drops in the table");
    }
    assert.ok(!/It was/.test(await label(page)), "nothing is told early");
    assert.equal(await flight(page), false, "no arrow of the flight yet");
    assert.equal(await page.isEnabled("#reveal"), n === 3, "the answers open after three tracks");
    answers.push({ ...seen, way, bends });
  }
  assert.equal(await page.locator("#alike button:enabled, #twin button:enabled").count(), 0, "the predictions are fixed");
  // A row can be changed until the answers are open.
  await press(page, "#tracks", "Track 2");
  assert.match(await page.innerText("#writeNote"), /Track 2 is in the table/);
  await press(page, "#name", "cannot tell");
  assert.match(await page.innerText("#writeNote"), /not yet in the table/);
  await page.click("#write");
  assert.equal((await cells(page, 2))[9], "cannot tell");
  await press(page, "#name", answers[1].name);
  await page.click("#write");
  assert.equal(await page.locator("#rows tr").count(), 3);
  assert.equal(await page.locator("#verdict li").count(), 0);
  await page.fill("#note2", "<i>the lead</i>");
  await page.reload({ waitUntil: "networkidle" });
  assert.equal(await page.inputValue("#note2"), "<i>the lead</i>", "the sheet survives a reload");
  await page.click("#reveal");
  assert.equal(await flight(page), true, "the flight is shown with the answers");
  const verdicts = await page.locator("#verdict li").allInnerTexts();
  assert.equal(verdicts.length, 3);
  for (const [i, text] of verdicts.entries()) {
    const { name, up, way } = answers[i];
    assert.ok(text.startsWith(`It was ${/^[ea]/.test(name) ? "an" : "a"} ${name}, flying ${up ? "up" : "down"}. The name is right.`), `${text} / ${name}`);
    assert.ok(text.includes(way === "cannot tell" ? "You left the direction open, and that fits" : "The direction is right, and your two ranges show it."), text);
    assert.ok(text.endsWith("your ranges hold both."), text);
    assert.ok(!text.includes("contradict"), text);
  }
  assert.ok(answers.some((a) => a.way === "cannot tell") && answers.some((a) => a.way !== "cannot tell"), "the tracks show both cases");
  assert.equal(await page.locator("#way button:enabled, #name button:enabled, #write:enabled, #tight:enabled, #wide:enabled").count(), 0, "the table is closed");
  const [file] = await Promise.all([page.waitForEvent("download"), page.click("#save")]);
  assert.equal(file.suggestedFilename(), "three-tracks.csv");

  // Wrong answers on other tracks.
  await start(page, SEEDS[1]);
  await press(page, "#alike", "mass");
  await press(page, "#twin", "no");
  const wrong = [];
  for (let n = 1; n <= 3; n++) {
    let bends = await measure(page, 0.04);
    const seen = await readTrack(page, bends);
    const light = seen.name !== "proton";
    // The mirror image: the other way and the other charge bend alike. Then a proton with ranges that are far off.
    const twin = { "electron e⁻": "positron e⁺", "positron e⁺": "electron e⁻", "muon μ⁻": "antimuon μ⁺", "antimuon μ⁺": "muon μ⁻" }[seen.name];
    if (!light) bends = await measure(page, 0.04, 1.5);
    const mirror = light && !wrong.some((w) => w.mirror);
    await press(page, "#way", light ? (mirror ? (seen.up ? "down" : "up") : "cannot tell") : seen.up ? "up" : "down");
    const name = light ? (mirror ? twin : "proton") : "muon μ⁻";
    await press(page, "#name", name);
    await page.click("#write");
    wrong.push({ mirror, light, name, seen });
  }
  await page.click("#reveal");
  for (const [i, { mirror, light, name, seen }] of wrong.entries()) {
    const text = await page.locator("#verdict li").nth(i).innerText();
    assert.ok(text.includes(`${seen.name}, flying ${seen.up ? "up" : "down"}.`), text);
    const wanted = mirror ? [`You wrote ${name}: the right mass, but the wrong charge.`, "The direction is wrong, and your ranges did not show it.", "hold both"]
      : light ? ["You wrote proton: the drops do not fit.", "You left the direction open, though your ranges do not overlap", "hold both"]
        : ["You wrote muon μ⁻: the drops do not fit.", "The direction is right, but your two ranges overlap", "contradict each other", "hold neither"];
    for (const phrase of wanted) assert.ok(text.includes(phrase), `"${phrase}" in "${text}"`);
    assert.equal(text.includes("contradict"), !light);
  }
  await press(page, "#tracks", "Track 1");
  assert.match(await label(page), /It was an? .*, flying (up|down)\.$/);
  await says(page, "main", "p = 0.3 B R", "6 mm of lead", "a third heavier than a muon");

  // A new start brings other tracks; a damaged sheet is not used.
  const old = await label(page);
  await page.click("#again");
  assert.equal(await page.locator("#rows tr").count(), 3, "one click empties nothing");
  await page.click("#again");
  assert.equal(await page.locator("#rows tr").count(), 0);
  assert.ok(!old.startsWith((await label(page)).slice(0, 60)), "other tracks");
  await page.evaluate(() => localStorage.setItem("pml-task-track", JSON.stringify({ rows: [{ track: 1 }], seed: 1, drafts: [] })));
  await page.reload({ waitUntil: "networkidle" });
  assert.equal(await page.innerText("#wait"), "Still to write: 3 tracks.");
}

const SEEDS = [24, 26]; // together they hold all five kinds
export const TRACK_PLAYS = [
  { name: "the task Three tracks can be done from the first question to the sheet", page: "task-track.html", play: trackTask },
];
