// Plays the two levels with real CMS events like a student. The events are read and counted here once more, straight from
// the files, and the published numbers are typed from their sources. Used by check_pages.js.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { close, drawn, press, texts } from "./plays.js";

// PDG 2026, as its database prints them; in GeV.
const MASSES = {
  "φ": [1.01946, "1019.460 ± 0.016 MeV"], "J/ψ": [3.0969, "3096.900 ± 0.006 MeV"], "ψ(2S)": [3.686097, "3686.097 ± 0.011 MeV"], "Υ(1S)": [9.4604, "9460.40 ± 0.10 MeV"],
  Z: [91.1879, "91.1879 ± 0.0020 GeV"], W: [80.3625, "80.3625 ± 0.0077 GeV"], H: [125.13, "125.13 ± 0.11 GeV"], Higgs: [125.13, "125.13 ± 0.11 GeV"], "Top quark": [172.6, "172.60 ± 0.27 GeV"],
};
const COLOURS = { muon: "#1b7f3b", electron: "#0b6fb8" }; // the light theme, as the key of the first level explains them

export function rows(file) {
  const [head, ...lines] = readFileSync(new URL(`../data/${file}`, import.meta.url), "utf8").trim().split(/\r?\n/).map((line) => line.split(","));
  return lines.map((cells) => Object.fromEntries(head.map((name, i) => [name, name === "Type" ? cells[i] : Number(cells[i])])));
}
// Energy and momentum of lepton n in a row; the files of record 545 give angles instead.
export function arrow(row, n, mass) {
  if (`E${n}` in row) return ["E", "px", "py", "pz"].map((name) => row[name + n]);
  const [pt, eta, phi] = ["pt", "eta", "phi"].map((name) => row[name + n]);
  return [Math.sqrt(pt ** 2 * Math.cosh(eta) ** 2 + mass ** 2), pt * Math.cos(phi), pt * Math.sin(phi), pt * Math.sinh(eta)];
}
export const add = (arrows) => [0, 1, 2, 3].map((i) => arrows.reduce((sum, a) => sum + a[i], 0));
export const massOf = ([E, x, y, z]) => Math.sqrt(E * E - x * x - y * y - z * z);

export const numbersIn = (text) => (text.match(/\d[\d,]*\.?\d*/g) ?? []).map((n) => Number(n.replaceAll(",", "")));
export const says = async (page, box, ...phrases) => {
  const text = (await page.locator(box).evaluate((el) => el.textContent)).replace(/\s+/g, " "); // folded notes too
  for (const phrase of phrases) assert.ok(text.includes(phrase), `${box} should say "${phrase}"`);
};
const tick = (page, name, value) => page.locator(`[name=${name}][value="${value}"]`).check();
export async function mark(page, from, to) {
  await page.fill("#from", String(from));
  await page.fill("#to", String(to));
}

// Reads the chart back from its own axes: which bar holds how many events, and which bars are lit.
export async function chart(page, id = "chart") {
  const all = await drawn(page, id);
  const labels = all.filter((d) => d.what === "fillText");
  const across = labels.filter((d) => d.at[1] < 38 && /^\d+$/.test(d.at[0])).map((d) => [Number(d.at[0]), d.at[2] - 4]);
  const along = labels.filter((d) => d.at[1] >= 38 && /^[\d.]+$/.test(d.at[0])).map((d) => [Number(d.at[0]), d.at[1]]);
  const line = ([[a, x], [b, y]]) => ({ to: (v) => x + ((v - a) * (y - x)) / (b - a), from: (p) => a + ((p - x) * (b - a)) / (y - x) });
  const [count, mass] = [line([across[0], across.at(-1)]), line([along[0], along.at(-1)])];
  for (const [value, x] of along) close(x, mass.to(value), 0.5, `the axis is even at ${value}`);
  for (const [value, y] of across) close(y, count.to(value), 0.5, `the axis is even at ${value}`);
  assert.ok(across.every(([, y]) => y > 4), "the top of the scale is in the picture");
  const floor = count.to(0);
  const rects = all.filter((d) => d.what === "fillRect").map(({ at: [x, y, w, h], fill }) => ({ from: mass.from(x), to: mass.from(x + w), n: count.from(y), h, bottom: y + h, fill }));
  const strips = rects.filter((r) => r.fill.startsWith("rgba"));
  const bars = rects.filter((r) => !r.fill.startsWith("rgba") && Math.abs(r.bottom - floor) < 0.01);
  return { bars, strips, title: texts(all).at(-1), mass, curve: all.filter((d) => d.what === "lineTo").map(({ at: [x, y] }) => [mass.from(x), count.from(y)]) };
}

export async function checkChart(page, masses, [low, high], width, window) {
  const { bars, strips } = await chart(page);
  const count = new Map();
  for (const m of masses.filter((m) => m >= low && m < high)) {
    const bin = Math.floor((m - low) / width + 1e-9);
    count.set(bin, (count.get(bin) ?? 0) + 1);
  }
  const bins = [...count].sort((a, b) => a[0] - b[0]);
  assert.equal(bars.length, bins.length, "one bar for each filled bin");
  const tallest = Math.max(...count.values());
  bins.forEach(([bin, n], i) => {
    const middle = low + (bin + 0.5) * width;
    close((bars[i].from + bars[i].to) / 2, middle, width * 0.25, "place of a bar");
    close(bars[i].n, n, 0.01 * tallest + 0.01, `height of the bar at ${middle}`);
  });
  const lit = (r) => (r.from + r.to) / 2 > window[0] && (r.from + r.to) / 2 < window[1];
  const colours = [bars.filter(lit), bars.filter((r) => !lit(r))].map((list) => new Set(list.map((r) => r.fill)));
  assert.deepEqual(colours.map((c) => [...c]), [["#0b7261"], ["#6b7079"]], "only the bars in the window are lit");
  const size = window[1] - window[0];
  [window[0], window[0] - size, window[1]].forEach((from, i) => {
    close(strips[i].from, from, 0.02 * (high - low), "start of a strip");
    close(strips[i].to - strips[i].from, size, 0.02 * (high - low), "width of a strip");
  });
}

// The tracks in the picture against the event: colour, way out, and bend. The field of CMS points towards the reader,
// so a positive particle turns clockwise.
async function checkTracks(page, leptons) {
  const all = await drawn(page, "detector");
  const tracks = [];
  all.forEach((d, i) => {
    if (d.what !== "beginPath" || all[i + 1]?.what !== "moveTo" || all[i + 2]?.what !== "lineTo") return;
    const end = all.findIndex((e, k) => k > i && e.what === "stroke");
    if (Object.values(COLOURS).includes(all[end]?.line)) tracks.push({ line: all[end].line, points: all.slice(i + 1, end).map((e) => e.at) });
  });
  const label = all.findIndex((d) => d.what === "fillText" && /^[\d.]+ c?m$/.test(d.at[0])); // the scale bar
  const [, start, end] = all.slice(0, label).filter((d) => d.what === "lineTo").slice(-3).map((d) => d.at[0]);
  const metre = Math.abs(end - all.slice(0, label).findLast((d) => d.what === "moveTo").at[0]) / (parseFloat(all[label].at[0]) / (all[label].at[0].endsWith("cm") ? 100 : 1));
  assert.equal(start, end);
  assert.equal(tracks.length, leptons.length, "one track for each lepton");
  return leptons.map(({ name, charge, p }, i) => {
    const { line, points } = tracks[i];
    assert.equal(line, COLOURS[name], `colour of a ${name}`);
    const [a, b] = points;
    const c = points[Math.min(points.length - 1, 6)];
    const out = Math.atan2(a[1] - b[1], b[0] - a[0]);
    const turn = (x) => Math.atan2(Math.sin(x), Math.cos(x));
    close(turn(out - Math.atan2(p[2], p[1])), 0, 0.12, "the way out of a track");
    const bend = (b[0] - a[0]) * (a[1] - c[1]) - (a[1] - b[1]) * (c[0] - a[0]);
    if (Math.abs(bend) > 1e-9) assert.equal(Math.sign(bend), -charge, "the way a track bends");
    return Math.max(...points.map(([x, y]) => Math.hypot(x - a[0], y - a[1]))) / metre;
  });
}

// "Left over: N ± e. Their mass: …" against a count of our own.
function checkCount(text, masses, [a, b]) {
  const inside = masses.filter((m) => m >= a && m < b).length;
  const sides = masses.filter((m) => (m >= 2 * a - b && m < a) || (m >= b && m < 2 * b - a)).length;
  const [said, background, left, error] = numbersIn(text);
  assert.equal(said, inside, text);
  close(background, sides / 2, 0.51, "background");
  close(left, inside - sides / 2, 0.51, "left over");
  close(error, Math.sqrt(inside + sides / 4), 0.51, "its uncertainty");
}

// The mean mass in the window after the background is taken away: half the count of the strips, on a straight slope
// between them. Every event counts as one more or one less (Poisson), and that gives the uncertainty.
function weighed(masses, [a, b]) {
  const [size, middle] = [b - a, (a + b) / 2];
  const inside = masses.filter((m) => m >= a && m < b);
  const left = masses.filter((m) => m >= a - size && m < a).length;
  const right = masses.filter((m) => m >= b && m < b + size).length;
  const steps = 1000; // the straight line, summed in thin slices
  let lean = 0;
  for (let i = 0; i < steps; i++) {
    const x = ((i + 0.5) / steps - 0.5) * size;
    lean += (((left + right) / 2 / size) + ((right - left) / 2 / size ** 2) * x) * x * (size / steps);
  }
  const peak = inside.length - (left + right) / 2;
  const off = (inside.reduce((sum, m) => sum + m - middle, 0) - lean) / peak;
  const pull = [...inside.map((m) => m - middle - off), ...Array(left).fill(size / 24 + off / 2), ...Array(right).fill(off / 2 - size / 24)];
  return { mass: middle + off, error: Math.sqrt(pull.reduce((sum, x) => sum + x * x, 0)) / peak };
}

// The chance that `least` or more of `all` events land in one of three equal strips, from the binomial formula.
function odds3(least, all) {
  let sum = 0;
  for (let k = least; k <= all; k++) {
    let term = 1;
    for (let i = 0; i < k; i++) term *= (all - i) / (i + 1) / 3;
    sum += term * (2 / 3) ** (all - k);
  }
  return sum;
}

async function checkNames(page, mine, error, unit, right) {
  const names = await page.locator("#names button").allInnerTexts();
  assert.ok(names.includes(right));
  for (const name of names) {
    await press(page, "#names", name);
    const text = await page.innerText("#verdict");
    const [known, printed] = MASSES[name];
    assert.ok(text.includes(`has a mass of ${printed}. You are `), text);
    const [off, times] = numbersIn(text.split("You are ")[1]);
    close(off, Math.abs(mine - known) * unit.size, unit.round, `${name}: the gap`);
    close(times, Math.abs(mine - known) / error, 0.06 + 0.01 * times, `${name}: the gap in units of the uncertainty`);
    assert.equal(text.includes("Not this one."), name !== right, text);
  }
}

const PEAKS = {
  low: { file: "cms-301/dimuon-Jpsi.csv", name: "muon", range: [2, 5], width: 0.05, window: [2.95, 3.25], right: "J/ψ", batch: 100, year: "2010", pt: 3 },
  "high-muons": { file: "cms-545/Zmumu.csv", name: "muon", mass: 0.1056584, range: [60, 120], width: 1, window: [86, 96], right: "Z", batch: 1000, year: "2011", pt: 30 },
  "high-electrons": { file: "cms-545/Zee.csv", name: "electron", mass: 0.000510999, range: [60, 120], width: 1, window: [86, 96], right: "Z", batch: 1000, year: "2011", pt: 30 },
};

async function peak(page, key) {
  const { file, name, mass = 0, range, width, window, right, batch, year, pt } = PEAKS[key];
  const high = key !== "low";
  await page.selectOption("#set", key);
  await page.waitForFunction(([y, who]) => !document.querySelector("#one").disabled && document.querySelector("#year").textContent === y && document.querySelector(".lepton").textContent === who, [year, name]);
  const events = rows(file).map((row) => {
    const leptons = [1, 2].map((n) => ({ name, charge: row[`Q${n}`], p: arrow(row, n, mass) }));
    const near = [1, 2].map((n) => ["iso", "isoTrack", "isoEcal", "isoHcal"].reduce((sum, what) => sum + (row[what + n] ?? 0), 0) / row[`pt${n}`]);
    const total = add(leptons.map((l) => l.p));
    return { row, leptons, near, total, mass: massOf(total) };
  });
  // Event by event: the sum in words and the picture.
  const ends = [];
  for (let i = 0; i < 12; i++) {
    if (i) await page.click("#one");
    const { row, leptons, total, mass: m } = events[i];
    const [a, b, both, momentum, both2, momentum2, pair] = numbersIn((await page.innerText("#sum")).replaceAll("²", ""));
    for (const [said, is] of [[a, leptons[0].p[0]], [b, leptons[1].p[0]], [both, total[0]], [both2, total[0]], [momentum, Math.hypot(...total.slice(1))], [momentum2, Math.hypot(...total.slice(1))], [pair, m]]) close(said, is, 0.0051, `event ${i + 1}`);
    const far = await checkTracks(page, leptons);
    if (row.Type === "GT") ends.push(far);
  }
  // The muon chambers of CMS fill 4 to 7.4 m (CMS 2017, detector). A muon found in the tracker is confirmed by the first of them only.
  if (!high) {
    close(Math.max(...ends.map(([, part]) => part)), 4.8, 0.3, "a muon found in the tracker ends at the first chamber");
    assert.ok(Math.max(...ends.map(([full]) => full)) > 6, "a global muon crosses the chambers");
  }
  await page.click("#more");
  await says(page, "#count", `of ${batch + 12} collected events pass your cuts`);
  assert.equal(await page.innerText("#more"), `Add ${batch}`);
  await says(page, "#result", "Drag across the chart");
  await page.click("#all");
  assert.equal(await page.isEnabled("#one"), false, "nothing is left to add");

  // Each cut keeps the events it names.
  const same = (e) => e.row.Q1 === e.row.Q2;
  const kept = async (what, fits) => says(page, "#count", `${events.filter(fits).length} of ${events.length} collected events pass your cuts.`).catch((error) => { throw new Error(`${what}: ${error.message}`); });
  await kept("no cut", () => true);
  await mark(page, ...window);
  await tick(page, "charges", "same");
  await kept("same charges", same);
  // The page says that electrons keep a small peak here, because the detector sometimes reads the wrong charge.
  assert.equal(await page.isVisible("#candidates"), name === "electron", "same charges show a peak for electrons only");
  if (name === "electron") await says(page, ".result", "Look for a small peak in same-charge pairs.");
  else await says(page, "#result", "That could be chance.");
  await tick(page, "charges", "opposite");
  await kept("opposite charges", (e) => !same(e));
  assert.deepEqual([await page.isVisible("#global"), await page.isVisible("#alone")], [!high, high], "each set has its own cut");
  await page.locator("#pt").evaluate((el, v) => { el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); }, pt);
  assert.equal(await page.innerText("#ptText"), high ? `${pt} GeV` : `${pt}.0 GeV`);
  await kept("sideways momentum", (e) => !same(e) && e.row.pt1 >= pt && e.row.pt2 >= pt);
  await page.locator("#pt").evaluate((el) => { el.value = 0; el.dispatchEvent(new Event("input", { bubbles: true })); });
  const clean = high ? (e) => !same(e) && e.near.every((n) => n < 0.15) : (e) => !same(e) && e.row.Type === "GG";
  await page.check(high ? "#alone" : "#global");
  await kept("the cut of this set", clean);
  await says(page, ".cuts", `Each ${name}'s sideways momentum`);
  await says(page, ".plot", `Real collisions, CMS, ${year}`);

  // The chart, its axis, a bar under the finger, and the window drawn by hand.
  const masses = events.filter(clean).map((e) => e.mass);
  await checkChart(page, masses, range, width, window);
  const { mass: axis, title } = await chart(page);
  assert.equal(title, `Mass of the ${name} pair, GeV`);
  await page.locator("#chart").scrollIntoViewIfNeeded();
  const box = await page.locator("#chart").boundingBox();
  const at = (m) => [box.x + axis.to(m), box.y + box.height / 2];
  const bin = range[0] + Math.floor((MASSES[right][0] - range[0]) / width) * width;
  await page.mouse.move(...at(bin + width / 2));
  const digits = high ? 1 : 2;
  assert.equal(await page.innerText("#tip"), `${bin.toFixed(digits)}–${(bin + width).toFixed(digits)} GeV: ${masses.filter((m) => m >= bin && m < bin + width).length} events`);
  const [from, to] = [range[0] + 0.3 * (range[1] - range[0]), range[0] + 0.45 * (range[1] - range[0])];
  await page.mouse.move(...at(from));
  await page.mouse.down();
  await page.mouse.move(...at(to), { steps: 3 });
  await page.mouse.up();
  for (const [id, m] of [["#from", from], ["#to", to]]) close(Number(await page.inputValue(id)), m, 0.01 * (range[1] - range[0]), "the window drawn by hand");
  await mark(page, range[0], range[0] + (window[1] - window[0]));
  await says(page, "#result", "Too close to the edge");

  // The measurement, and every name on offer.
  await mark(page, ...window);
  const text = await page.innerText("#result");
  checkCount(text, masses, window);
  const own = weighed(masses, window);
  const moved = high ? Math.max(...[-1, 1].map((d) => Math.abs(weighed(masses, window.map((x) => x + d)).mass - own.mass))) : 0;
  const found = { mass: own.mass, massError: Math.hypot(own.error, moved) };
  const [mine, error] = numbersIn(text.split("Their mass: ")[1]);
  close(mine, found.mass * (high ? 1 : 1000), high ? 0.0051 : 0.51, "the mass");
  close(error, found.massError * (high ? 1 : 1000), high ? 0.0061 : 0.6, "its uncertainty");
  assert.match(text, high ? /Their mass: [\d.]+ ± [\d.]+ GeV\. Moving the window by 1 GeV/ : /Their mass: \d+ ± \d+ MeV\.$/);
  if (high) close(numbersIn(text.split("up to ")[1])[0], moved, 0.0051, "the change with the window");
  await checkNames(page, found.mass, found.massError, high ? { size: 1, round: 0.007 } : { size: 1000, round: 0.6 }, right);
  await press(page, "#names", right);
  if (!high) return says(page, "#verdict", "You found the J/ψ: a charm quark bound to its own antiquark.", "in 1974.");
  await says(page, "#verdict", "You found the Z, first seen at CERN in 1983.", "It is 2.5 GeV wide", "lives only about 2.6 × 10⁻²⁵ s");
  // The line is a peak at the measured mass, 2.4955 GeV wide at half height (PDG 2026), over a floor.
  const { curve } = await chart(page);
  const [top, height] = curve.reduce((best, point) => (point[1] > best[1] ? point : best));
  close(top, found.mass, 0.1, "the top of the line");
  const inside = masses.filter((m) => m >= window[0] && m < window[1]).length;
  close(curve.reduce((sum, [, n]) => sum + n, 0) / curve.length * (window[1] - window[0]) / width / inside, 1, 0.02, "the events under the line");
  const floor = curve[0][1] - (height - curve[0][1]) * (1.24775 / (top - curve[0][0])) ** 2; // the tail falls as one over the distance squared
  const upper = curve.filter(([, n]) => n > (height + floor) / 2).map(([m]) => m);
  close(upper.at(-1) - upper[0], 2.4955, 0.15, "the width of the line");
}

async function peaks(page) {
  for (const key of Object.keys(PEAKS)) await peak(page, key);
  await says(page, ".result", "opposite charges", "less than 15% of their own sideways momentum", "2.5 GeV at half height", "2.984 ± 0.008, so three", "10,000 pairs of each kind", "with pair masses from 60 to 120 GeV", "J/psi to two muons from 2010", "with pair masses from 2 to 5 GeV", "1983", "1974");
}

async function higgs(page) {
  const files = ["2e2mu", "4e", "4mu"].flatMap((kind) => [2011, 2012].map((year) => [kind, year]));
  const events = files.flatMap(([kind, year]) => rows(`cms-5200/${kind}_${year}.csv`).map((row) => {
    const leptons = [1, 2, 3, 4].map((n) => ({ name: Math.abs(row[`PID${n}`]) === 13 ? "muon" : "electron", charge: row[`Q${n}`], p: arrow(row, n) }));
    return { kind, row, leptons, total: add(leptons.map((l) => l.p)) };
  })).sort((a, b) => a.row.Run - b.row.Run || a.row.Event - b.row.Event);
  await page.waitForFunction(() => !document.querySelector("#one").disabled);
  const near = new Set();
  for (let i = 0; i < 25; i++) {
    if (i) await page.click("#one");
    const { row, leptons, total } = events[i];
    const text = await page.innerText("#sum");
    const [E, p, E2, p2, mass, one, two] = numbersIn(text.replaceAll("²", ""));
    const momentum = Math.hypot(...total.slice(1));
    for (const [said, is] of [[E, total[0]], [E2, total[0]], [p, momentum], [p2, momentum], [mass, row.M], [one, row.mZ1], [two, row.mZ2]]) close(said, is, 0.101, `event ${i + 1}`);
    const whole = [row.mZ1, row.mZ2].filter((m) => Math.abs(m - 91.1879) < 10).length;
    near.add(whole);
    assert.ok(text.endsWith(`GeV; ${["neither is", "one is", "both are"][whole]} close to the mass of a Z.`), text);
    if (i < 8) await checkTracks(page, leptons);
  }
  assert.ok(near.size > 1, "events of more than one sort were seen");
  await page.click("#more");
  await says(page, "#count", "50 of 50 collected events are shown. The files hold 278.");
  await page.click("#all");
  for (const kind of ["4mu", "4e", "2e2mu", "any"]) {
    await tick(page, "kind", kind);
    await says(page, "#count", `${events.filter((e) => kind === "any" || e.kind === kind).length} of 278 collected`);
  }
  const masses = events.map((e) => massOf(e.total));

  // The Z first, then the window of the discovery paper.
  for (const [window, right] of [[[85, 97], "Z"], [[121.5, 130.5], "Higgs"]]) {
    if (right === "Higgs") await page.click("#cms");
    else await mark(page, ...window);
    assert.deepEqual([await page.inputValue("#from"), await page.inputValue("#to")].map(Number), window);
    await checkChart(page, masses, [70, 190], 3, window);
    const text = await page.innerText("#result");
    const inside = masses.filter((m) => m >= window[0] && m < window[1]).length;
    const strips = masses.filter((m) => m >= 2 * window[0] - window[1] && m < 2 * window[1] - window[0]).length - inside;
    const [a, b, background, left, error, mine, plus] = numbersIn(text.replace("two strips", ""));
    assert.deepEqual([a, b], [inside, strips], text);
    close(background, strips / 2, 0.051, "background");
    close(left, inside - strips / 2, 0.051, "left over");
    close(error, Math.sqrt(inside + strips / 4), 0.051, "its uncertainty");
    const own = weighed(masses, window);
    const found = { mass: own.mass, massError: own.error };
    close(mine, found.mass, 0.051, "the mass");
    close(plus, found.massError, 0.051, "its uncertainty");
    await checkNames(page, found.mass, found.massError, { size: 1, round: 0.051 }, right);

    // Chance: thrown, and computed.
    const all = inside + strips;
    await says(page, "#odds", `Throw your ${all} events at random`, `How often do ${inside} or more land in the window?`);
    for (let i = 0; i < 30; i++) await page.click("#play");
    const odds = await page.innerText("#odds");
    const [plays, orMore] = numbersIn(odds);
    assert.deepEqual([plays, orMore], [30000, inside], odds);
    const p = odds3(inside, all);
    const hits = odds.includes(" once.") ? 1 : Number(odds.match(/window (\d+) times/)[1]);
    close(hits, 30000 * p, 5 * Math.sqrt(30000 * p) + 2, "plays with as many events");
    const [, digits, power, sigma] = odds.match(/Computed exactly: ([\d.]+)(?: × 10⁻([⁰¹²³⁴⁵⁶⁷⁸⁹]+))?%, or ([\d.]+) sigma\.$/);
    const percent = digits / 10 ** [...power ?? ""].reduce((n, c) => 10 * n + "⁰¹²³⁴⁵⁶⁷⁸⁹".indexOf(c), 0);
    close(percent / (100 * p), 1, 0.06, "the exact chance");
    close(Number(sigma), right === "Z" ? 7.7 : 2.7, 0.01, "sigma"); // one-sided tail: 7.5e-15 and 0.39%, from a table of the bell curve
    const picture = await drawn(page, "chance");
    const bars = picture.filter((d) => d.what === "fillRect").slice(0, all + 1);
    const red = bars.filter((d) => d.fill === "#d2502c").length;
    assert.equal(red, all + 1 - inside, "red from the reader's own count on");
    const label = picture.find((d) => d.what === "fillText" && d.at[0] === `yours: ${inside}`);
    const line = picture.findLast((d) => d.what === "fillRect").at;
    close(line[0] + line[2] / 2, bars[inside].at[0] + bars[inside].at[2] / 2, 1, "the line stands on the reader's own bar");
    assert.ok(label, "the reader's count is named");
    const most = bars.reduce((best, d, k) => (d.at[3] > bars[best].at[3] ? k : best), 0);
    close(most, all / 3, 2.5, "chance puts a third of the events in the window");

    await page.click("#look");
    const anywhere = await page.innerText("#anywhere");
    if (right === "Z") {
      assert.ok(anywhere.includes("covers 104 to 166 GeV") && anywhere.includes("does not fit"), anywhere);
      await press(page, "#names", "Z");
      await says(page, "#verdict", "sometimes makes two more on the way");
    } else {
      const field = masses.filter((m) => m >= 104 && m < 166).length;
      assert.deepEqual(numbersIn(anywhere).slice(0, 3), [field, 104, 166], anywhere);
      close(Number(anywhere.match(/about ([\d.]+)% of the plays/)[1]), 5, 3.5, "a bump as good anywhere");
      // 12 events against 18 in all three strips: 2.7 sigma. CMS 2012: 3.2 from four leptons, 5.0 in all.
      await press(page, "#names", "Higgs");
      await says(page, "#verdict", "But 2.7 sigma is not a discovery: physicists ask for 5. In 2012 CMS had 3.2 sigma from four leptons alone and reached 5.0 only");
    }
  }
  await mark(page, 140, 150);
  const flat = masses.filter((m) => m >= 140 && m < 150).length - masses.filter((m) => (m >= 130 && m < 140) || (m >= 150 && m < 160)).length / 2;
  assert.equal((await page.innerText("#result")).includes("Nothing stands out here."), flat <= 0);
  assert.equal(await page.isVisible("#test"), flat > 0);
  await says(page, ".result", "Two whole Z weigh 182 GeV", "near 91 GeV is the Z itself", "3 sigma is about 1 in 700, 5 sigma about 1 in 3.5 million", "counted 9 events and expected 3.8 without a Higgs", "Higgs candidate events from 2011 and 2012");
}

// The study task on the same events, from the first question to the sheet.
async function higgsTask(page) {
  const masses = ["2e2mu", "4e", "4mu"].flatMap((kind) => [2011, 2012].flatMap((year) => rows(`cms-5200/${kind}_${year}.csv`).map((r) => r.M))).filter((m) => m >= 104 && m < 166);
  const cells = async (n) => page.locator(`#rows tr:nth-child(${n}) td`).allInnerTexts();
  const bars = async () => (await drawn(page, "chart")).filter((d) => d.what === "fillRect" && ["#0b7261", "#6b7079"].includes(d.fill)).length;
  await page.waitForFunction(() => !document.querySelector("#result").textContent.startsWith("Loading"));
  await mark(page, 121.5, 130.5);
  assert.equal(await page.isEnabled("#write"), false, "no window before the predictions");
  assert.equal(await bars(), 0, "the events are hidden");
  assert.match(await page.innerText("#result"), /stay hidden/);
  await press(page, "#best", "below 1 sigma");
  await press(page, "#fair", "too small");
  await page.click("#write");
  assert.ok(await bars() > 10, "the events are shown");
  assert.equal(await page.locator("#best button:enabled, #fair button:enabled").count(), 0, "the predictions are fixed");
  // 12 events against 6: 0.39%, 2.7 sigma, from the binomial formula.
  const first = await cells(1);
  assert.deepEqual(first.slice(0, 8), ["1", "CMS", "121.5 to 130.5", "before looking", "12", "6", `${(100 * odds3(12, 18)).toFixed(2)}%`, "2.7"]);
  close(parseFloat(first[8]), 5, 2.5, "the chance anywhere");
  assert.equal(await page.locator("#rows tr:first-child button").count(), 1, "the first window cannot be taken out");
  // The hunt on the real events.
  await mark(page, 119, 127);
  const inside = masses.filter((m) => m >= 119 && m < 127).length;
  const sides = masses.filter((m) => m >= 111 && m < 135).length - inside;
  assert.ok((await page.innerText("#result")).startsWith(`${inside} events in the window, ${sides} in the two strips`));
  await page.click("#write");
  assert.deepEqual((await cells(2)).slice(3, 6), ["after looking", String(inside), String(sides)]);
  assert.match(await page.innerText("#verdict"), /3 more sets without a Higgs/);
  // Three sets without a particle, each a new one; a look at the real events in between does not change the set.
  await press(page, "#sets", "made up, no Higgs");
  const seen = new Set();
  for (let set = 1; set <= 3; set++) {
    assert.match(await page.innerText("#setName"), new RegExp(`^Set ${set}, made up by chance`));
    await mark(page, 120, 130);
    const before = await page.innerText("#result");
    await press(page, "#sets", "real, from CMS");
    await press(page, "#sets", "made up, no Higgs");
    assert.equal(await page.innerText("#result"), before, "the set waits");
    // As many events as the real ones: the bars add up.
    const { bars: list } = await chart(page);
    close(list.reduce((sum, b) => sum + b.n, 0), masses.length, 0.1, "as many events as the real ones");
    seen.add(list.map((b) => `${b.from.toFixed(0)}:${b.n.toFixed(0)}`).join());
    await page.click("#write");
    assert.equal((await cells(set + 2))[1], `no Higgs, set ${set}`);
  }
  assert.equal(seen.size, 3, "three different sets");
  assert.equal(await page.isEnabled("#reveal"), false, "nothing is shown before the student commits");
  assert.ok(!(await page.innerText("main")).includes("125.13"), "the published value stays hidden");
  assert.equal(await page.locator("#rows tr:nth-child(3)").getByRole("button", { name: "as my answer" }).count(), 0, "a made-up row is no answer");
  await page.locator("#rows tr:nth-child(1) button").first().click();
  await press(page, "#claim", "There is a hint; it may be chance");
  await page.fill("#note1", "<b>rows 3 to 5</b>");
  await page.click("#reveal");
  const mine = odds3(12, 18);
  const better = [];
  for (const n of [3, 4, 5]) { const row = await cells(n); if (Number(row[4]) * 2 > Number(row[5]) && odds3(Number(row[4]), Number(row[4]) + Number(row[5])) <= mine) better.push(n); }
  await says(page, "#verdict", "3.2 sigma from its own four-lepton events, and 5.0 sigma together", "You have 2.7.", `you wrote down 3 bumps, and ${["none was", "one was", "2 were", "3 were"][better.length]} at least as good`,
    "the chance in this window is the fair one", "Your claim fits", "at 125.13 ± 0.11 GeV, and your window holds it");
  await press(page, "#sets", "real, from CMS");
  await mark(page, 140, 150);
  await page.click("#write");
  assert.deepEqual(await page.locator("#answerSources a").evaluateAll((links) => links.map((a) => a.getAttribute("href")).filter((href) => href.includes("arxiv"))), ["https://arxiv.org/abs/1207.7235"], "the numbers of CMS lead to CMS");
  await page.fill("#note2", "typed last");
  await page.reload({ waitUntil: "networkidle" });
  assert.equal(await page.locator("#rows tr").count(), 6, "the sheet survives a reload");
  assert.equal((await cells(6))[0], "6*", "a late row carries a star");
  assert.equal(await page.inputValue("#note1"), "<b>rows 3 to 5</b>");
  assert.equal(await page.inputValue("#note2"), "typed last", "a note is kept as it is typed");
  const [file] = await Promise.all([page.waitForEvent("download"), page.click("#save")]);
  assert.equal(file.suggestedFilename(), "higgs-or-chance.csv");
  // A second go: the sheet remembers that the events were seen, and the other verdicts.
  await page.click("#again");
  assert.equal(await page.locator("#rows tr").count(), 6, "one click empties nothing");
  await page.click("#again");
  assert.equal(await page.locator("#rows tr").count(), 0);
  assert.equal(await bars(), 0, "the events are hidden again");
  await press(page, "#best", "more than 2 sigma");
  await press(page, "#fair", "right");
  await mark(page, 110, 116);
  await page.click("#write");
  assert.equal((await cells(1))[3], "seen before");
  await page.click("#write");
  await press(page, "#sets", "made up, no Higgs");
  for (let i = 0; i < 4; i++) await page.click("#write");
  await page.locator("#rows tr:nth-child(6) button").last().click();
  await page.locator("#rows tr:nth-child(2) button").first().click();
  await press(page, "#claim", "We found a new particle");
  await page.click("#reveal");
  await says(page, "#verdict", "the fair number is the chance anywhere", "do not carry your claim", "your window misses it");
  await page.click("#again");
  await page.click("#again");
  await press(page, "#best", "1 to 2 sigma");
  await press(page, "#fair", "too large");
  await mark(page, 110, 116);
  await page.click("#write");
  await page.click("#write");
  await press(page, "#sets", "made up, no Higgs");
  for (let i = 0; i < 3; i++) await page.click("#write");
  await page.locator("#rows tr:nth-child(1) button").first().click();
  await press(page, "#claim", "There is a hint; it may be chance");
  await page.click("#reveal");
  await says(page, "#verdict", "not even a hint");
  // The answer stays with its row when a row above it goes; a damaged sheet gives an empty one.
  await page.click("#again");
  await page.click("#again");
  await press(page, "#best", "1 to 2 sigma");
  await press(page, "#fair", "right");
  for (const [a, b] of [[110, 116], [112, 118], [121.5, 130.5]]) {
    await mark(page, a, b);
    await page.click("#write");
  }
  await page.locator("#rows tr:nth-child(3) button").first().click();
  await page.locator("#rows tr:nth-child(2) button").last().click();
  await says(page, "#chosen", "Your row 2: 121.5 to 130.5 GeV");
  await page.evaluate(() => localStorage.setItem("pml-task-higgs", JSON.stringify({ rows: [{ when: "before" }] })));
  await page.reload({ waitUntil: "networkidle" });
  assert.equal(await page.locator("#rows tr").count(), 0, "a damaged sheet is not used");
  assert.match(await page.innerText("#result"), /Drag across the chart/);
}

export const EVENT_PLAYS = [
  { name: "Find the peak: every number, bar and track is that of the CMS events", page: "peak.html", play: peaks },
  { name: "Find the Higgs: events, bump, chance and verdicts are right", page: "higgs.html", play: higgs },
  { name: "the task Higgs or chance can be done from the first question to the sheet", page: "task-higgs.html", play: higgsTask },
];
