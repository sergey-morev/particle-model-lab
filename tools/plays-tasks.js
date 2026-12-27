// Plays the corners of the two study tasks with real events: limits, what is still missing, every verdict, the table and
// the sheet. The way from the first question to the end is in plays.js and plays-events.js. Used by check_pages.js.
import assert from "node:assert/strict";
import { close, press } from "./plays.js";
import { add, arrow, chart, checkChart, mark, massOf, rows } from "./plays-events.js";

const cells = (page, n) => page.locator(`#rows tr:nth-child(${n}) td`).allInnerTexts();
const heads = (page) => page.locator("thead th").allInnerTexts();
const names = (page, box) => page.locator(`${box} button`).allInnerTexts();
const says = async (page, box, text) => assert.equal((await page.locator(box).innerText()).trim(), text);
const answers = (page) => page.locator("#rows button[aria-pressed]").evaluateAll((list) => list.map((b) => [b.textContent, b.getAttribute("aria-pressed"), b.disabled]));
const button = (page, name) => page.locator("#rows").getByRole("button", { name, exact: true });
const links = (page, box) => page.locator(`${box} a`).evaluateAll((list) => list.map((a) => a.getAttribute("href")));
const STATISTICS = "https://pdg.lbl.gov/2026/reviews/rpp2026-rev-statistics.pdf";

// Opens the page with a sheet that was kept before.
async function open(page, key, sheet) {
  await page.evaluate(([k, s]) => localStorage.setItem(k, s), [key, JSON.stringify(sheet)]);
  await page.reload({ waitUntil: "networkidle" });
}

// Drags a window from right to left over the chart, then asks one bar for its number.
async function drag(page, [from, to], [bar, count]) {
  await page.locator("#chart").scrollIntoViewIfNeeded();
  const { mass } = await chart(page);
  const box = await page.locator("#chart").boundingBox();
  const at = (m) => [box.x + mass.to(m), box.y + box.height / 2];
  await page.mouse.move(...at(to));
  await page.mouse.down();
  await page.mouse.move(...at((from + to) / 2));
  await page.mouse.move(...at(from));
  await page.mouse.up();
  close(Number(await page.inputValue("#from")), from, 0.5, "left edge of the dragged window");
  close(Number(await page.inputValue("#to")), to, 0.5, "right edge of the dragged window");
  await page.mouse.move(...at(bar));
  assert.match(await page.innerText("#tip"), new RegExp(`: ${count} events$`));
}

// What both tasks do alike: the empty sheet, the print, a full table, the answer that goes with its row.
async function sheet(page, { add, answer, spare }) {
  assert.equal(await page.isEnabled("#save"), false, "an empty table is no file");
  assert.equal(await page.isVisible("#empty"), true);
  assert.equal(await page.locator("#note1 + .written").textContent(), "(empty)");
  await page.fill("#note1", "my words");
  assert.equal(await page.locator("#note1 + .written").textContent(), "my words", "the print shows what was typed");
  await says(page, "#kept", "Kept in this browser only. Nothing is sent anywhere.");
  await page.evaluate(() => { window.print = () => { document.title = "printed"; }; });
  await page.click("#print");
  assert.equal(await page.title(), "printed");
  for (let n = await page.locator("#rows tr").count(); n < 12; n++) {
    assert.equal(await page.isEnabled("#write"), true, `room for row ${n + 1}`);
    await add(n);
  }
  assert.equal(await page.isEnabled("#save"), true);
  assert.equal(await page.isVisible("#empty"), false);
  assert.equal(await page.isVisible("#late"), false, "no star, no note about it");
  assert.equal(await page.isEnabled("#write"), false, "twelve rows are a full sheet");
  await says(page, "#writeNote", "The sheet is full: 12 rows. Take one out to go on.");
  await button(page, `Take row ${spare} out`).click();
  assert.equal(await page.isEnabled("#write"), true);
  await says(page, "#writeNote", "");
  // The answer goes with its row.
  await button(page, `Row ${answer} as my answer`).click();
  assert.deepEqual((await answers(page)).map(([text, pressed]) => `${text} ${pressed}`), (await answers(page)).map((_, i) => (i === answer - 1 ? "my answer true" : "choose false")));
  await button(page, `Take row ${answer} out`).click();
  await says(page, "#chosen", "No row chosen yet.");
}

async function massOfZ(page) {
  const events = Object.fromEntries([["muons", "Zmumu"], ["electrons", "Zee"]].map(([name, file]) => [name, rows(`cms-545/${file}.csv`)]));
  assert.deepEqual([events.muons.length, events.electrons.length], [10000, 10000]);
  assert.deepEqual(await heads(page), ["Row", "Pairs of", "Events", "Window, GeV", "Mass, GeV", "Counting error, GeV", "Change with window, GeV", "Changed", "Answer"]);
  assert.deepEqual(await names(page, "#counting"), ["stay the same", "get about 3 times smaller", "get 10 times smaller"]);
  assert.deepEqual(await names(page, "#shift"), ["yes, just as much", "no, hardly"]);
  assert.deepEqual(await names(page, "#sizes"), ["1,000", "2,000", "5,000", "10,000"]);
  assert.deepEqual(await links(page, "#dataSources"), ["https://opendata.cern.ch/record/545", "https://arxiv.org/abs/1107.4789", STATISTICS]);
  assert.ok((await links(page, "#answerSources")).some((to) => to.startsWith("https://pdg.lbl.gov/2026/")) && (await links(page, "#answerSources")).includes("https://arxiv.org/abs/physics/0312102"));
  await mark(page, 86, 96);
  await says(page, "#writeNote", "First answer both questions of step 1.");
  await press(page, "#counting", "get about 3 times smaller");
  await press(page, "#shift", "yes, just as much");
  for (const [a, b] of [[90, 90.5], [96, 86], [59, 70], [115, 121]]) {
    await mark(page, a, b);
    await says(page, "#result", "Drag across the chart to mark a window around the peak, or type its edges.");
    assert.equal(await page.isEnabled("#write"), false, `${a} to ${b} is no window`);
  }
  for (const lepton of ["electrons", "muons"]) {
    await press(page, "#leptons", lepton);
    await page.waitForFunction(() => !document.querySelector("#result").textContent.startsWith("Loading"));
    await mark(page, 86, 96);
    assert.equal((await chart(page)).title, `Mass of the pair of ${lepton}, GeV`);
    // Opposite charges, and less than 15% of its own sideways momentum close to each lepton. PDG 2026 masses, in GeV.
    const lonely = (r) => [1, 2].every((n) => ["iso", "isoTrack", "isoEcal", "isoHcal"].reduce((sum, what) => sum + (r[what + n] ?? 0), 0) < 0.15 * r[`pt${n}`]);
    const pairs = events[lepton].slice(0, 1000).filter((r) => r.Q1 !== r.Q2 && lonely(r));
    await checkChart(page, pairs.map((r) => massOf(add([1, 2].map((n) => arrow(r, n, lepton === "muons" ? 0.1056584 : 0.000510999))))), [60, 120], 1, [86, 96]);
  }
  const { bars } = await chart(page);
  await drag(page, [84, 98], [91.5, Math.round(bars.find((b) => b.from < 91.5 && b.to > 91.5).n)]);
  await mark(page, 86, 96);
  assert.match(await page.innerText("#result"), /^Mass: \d\d\.\d\d GeV\. Counting error: 0\.\d{3} GeV\. Moving the window by 1 GeV changes the mass by up to \d\.\d\d GeV\.$/);

  await says(page, "#verdict", "Write at least 3 rows first.");
  await sheet(page, {
    answer: 3, spare: 12,
    async add(n) {
      await page.fill("#to", String(96 + (n % 3) / 10));
      await page.click("#write");
      assert.equal((await cells(page, n + 1))[3], `86 to ${96 + (n % 3) / 10}`);
      if (n < 2) await says(page, "#verdict", "Write at least 3 rows first.");
    },
  });
  await says(page, "#verdict", "Choose the row that is your answer.");
  await button(page, "Row 1 as my answer").click();
  for (const error of ["", "0", "-1"]) {
    await page.fill("#error", error);
    await says(page, "#verdict", "Write your own uncertainty, larger than zero.");
    assert.equal(await page.isEnabled("#reveal"), false);
  }
  // Both sides of the line: two uncertainties, against 91.1879 GeV of PDG 2026.
  const kept = await page.evaluate(() => JSON.parse(localStorage.getItem("pml-task-z")));
  for (const [mass, times, side] of [[91.1879 - 0.36, 1.8, "below"], [91.1879 - 0.44, 2.2, "below"], [91.1879 + 0.44, 2.2, "above"]]) {
    await open(page, "pml-task-z", { ...kept, error: "0.2", shown: false, rows: kept.rows.map((r) => ({ ...r, mass, counting: 0.1 })) });
    await page.click("#reveal");
    await says(page, "#verdict", `Published: 91.1879 ± 0.0020 GeV. Yours: ${mass.toFixed(2)} ± 0.2 GeV. You are ${(0.2 * times).toFixed(2)} GeV ${side}: ${times.toFixed(1)} times your uncertainty, and ${(2 * times).toFixed(1)} times the counting error alone. `
      + (times < 2 ? "Your uncertainty covers the gap. Say in step 4 what it is made of." : "Your uncertainty does not cover the gap. That is no failed task: something is missing in it. Step 4 asks what."));
  }
  await closed(page);
  assert.equal(await page.isEnabled("#error"), false);
  await mark(page, 86, 96);
  await page.click("#write");
  assert.equal(await page.isVisible("#late"), true, "the star is explained");
}

// After the published value the answer stays as it is.
async function closed(page) {
  assert.ok((await answers(page)).every(([, , disabled]) => disabled), "the answer cannot be changed");
  assert.equal(await page.locator("#rows").getByRole("button", { name: /^Take row/ }).count(), 0, "no row can be taken out");
  assert.equal(await page.isEnabled("#reveal"), false);
}

async function higgsOrChance(page) {
  const KEY = "pml-task-higgs";
  const masses = ["2e2mu", "4e", "4mu"].flatMap((kind) => [2011, 2012].flatMap((year) => rows(`cms-5200/${kind}_${year}.csv`).map((r) => r.M)));
  await page.waitForFunction(() => !document.querySelector("#result").textContent.startsWith("Loading"));
  assert.deepEqual(await heads(page), ["Row", "Events", "Window, GeV", "Window chosen", "Inside", "In the strips", "Chance here", "Sigma", "Chance anywhere", "Answer"]);
  assert.deepEqual(await names(page, "#best"), ["below 1 sigma", "1 to 2 sigma", "more than 2 sigma"]);
  assert.deepEqual(await names(page, "#fair"), ["right", "too small", "too large"]);
  assert.deepEqual(await names(page, "#claim"), ["We found a new particle", "There is a hint; it may be chance", "There is no new particle here"]);
  assert.deepEqual(await links(page, "#dataSources"), ["https://opendata.cern.ch/record/5200", STATISTICS]);
  assert.deepEqual([await page.isVisible("#before"), await page.isVisible("#after"), await page.isVisible("#frozen")], [true, false, false]);
  await says(page, "#tryTitle", "2. Fix a window before you look");
  await says(page, "#verdict", "First fix a window.");
  for (const [a, b] of [[103, 110], [160, 167], [130, 120]]) {
    await mark(page, a, b);
    await says(page, "#result", "Drag across the chart to mark a window, or type its edges.");
  }
  await mark(page, 121.5, 130.5);
  await says(page, "#writeNote", "First answer both questions of step 1.");
  // Each answer is kept under its own name.
  for (const [name, value] of [["right", "right"], ["too large", "large"], ["too small", "small"]]) {
    await press(page, "#fair", name);
    assert.equal(await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).fair, KEY), value);
  }
  await press(page, "#best", "1 to 2 sigma");
  await says(page, "#write", "Fix it and show the events");
  await sheet(page, {
    answer: 2, spare: 12,
    async add(n) {
      if (n === 1) {
        assert.deepEqual([await page.isVisible("#before"), await page.isVisible("#after"), await page.isVisible("#frozen")], [false, true, true]);
        await says(page, "#tryTitle", "2. Hunt for a better bump");
        await says(page, "#write", "Write it in the table");
        await says(page, "#setName", "The real events.");
        assert.equal((await chart(page)).title, "Mass of the four leptons, GeV");
        await checkChart(page, masses, [104, 166], 2, [121.5, 130.5]);
        await drag(page, [118, 126], [125, masses.filter((m) => m >= 124 && m < 126).length]);
        await mark(page, 121.5, 130.5);
        assert.equal(await page.locator("#rows").getByRole("button", { name: /^Take row/ }).count(), 0, "the first window stays");
      }
      await page.click("#write");
      await says(page, "#verdict", "Still to write: " + (n ? "" : "one more window on the real events and ") + "3 more sets without a Higgs.");
    },
  });
  await press(page, "#sets", "made up, no Higgs");
  await says(page, "#setName", "Set 1, made up by chance: no particle in it. After you write a row you get a new set.");
  await button(page, "Take row 2 out").click();
  await button(page, "Take row 2 out").click();
  for (const left of ["2 more sets", "1 more set", ""]) {
    await page.click("#write");
    await says(page, "#verdict", left ? `Still to write: ${left} without a Higgs.` : "Choose the row that you would publish.");
  }
  await button(page, "Row 1 as my answer").click();
  await says(page, "#verdict", "Choose what you may write.");
  assert.equal(await page.isEnabled("#reveal"), false);
  await press(page, "#claim", "There is a hint; it may be chance");
  assert.equal(await page.isEnabled("#reveal"), true);

  // Every verdict, on sheets made for it. The numbers of CMS and PDG are typed from arXiv:1207.7235 and PDG 2026.
  const row = { set: 0, from: 121.5, to: 130.5, when: "before", inside: 12, sides: 6, luck: 0.0039, sigma: 2.7, anywhere: 0.049 };
  const none = [0.5, 0.0039, 0.001].map((luck, i) => ({ ...row, set: i + 1, when: "after", luck }));
  const late = { ...none[2], set: 4, late: true };
  const FITS = "Your claim fits what these events can show. ";
  const OVER = "These events alone do not carry your claim. ";
  const RULED = "Your claim says more than these events can show: too few events cannot rule a particle out. ";
  for (const [mine, claim, sets, better, judged] of [
    [{}, "hint", none, "3 bumps, and 2 were", FITS],
    [{}, "found", none.slice(0, 2), "2 bumps, and one was", OVER],
    [{}, "none", [none[0], late], "1 bumps, and none was", RULED],
    [{ sigma: 0.9 }, "hint", none, "3 bumps, and 2 were", "Below 1 sigma this row is not even a hint. "],
    [{ sigma: 1.1 }, "hint", none, "3 bumps, and 2 were", FITS],
    [{ sigma: 4.9 }, "found", none, "3 bumps, and 2 were", OVER],
    [{ sigma: 5 }, "found", none, "3 bumps, and 2 were", ""],
    [{ when: "after", anywhere: 0 }, "hint", none, "3 bumps, and 2 were", FITS],
    [{ when: "again", anywhere: 0.049, to: 125 }, "hint", none, "3 bumps, and 2 were", FITS],
    [{ from: 125.5 }, "hint", none, "3 bumps, and 2 were", FITS],
  ]) {
    const all = { ...row, ...mine };
    await open(page, KEY, { rows: [all, ...sets], answer: 0, claim, shown: true, set: 0, next: 5, seed: 1, best: "2", fair: "small", notes: {} });
    const fair = all.when === "before" ? "You fixed this window before you looked, so the chance in this window is the fair one. "
      : `You had seen the events before you chose this window, so the fair number is the chance anywhere: ${all.anywhere ? "4.9%" : "below 0.1%"}. `;
    await says(page, "#verdict", "CMS, 2012: 3.2 sigma from its own four-lepton events, and 5.0 sigma together with other decays. Physicists ask for 5 before they say “discovery”. "
      + `You have ${all.sigma.toFixed(1)}. In events without a Higgs you wrote down ${better} at least as good as this one. ${fair}${judged}`
      + `Many more events have settled it since. The Higgs is there, at 125.13 ± 0.11 GeV, and your window ${all.from < 125.13 && all.to > 125.13 ? "holds" : "misses"} it. So a thing can be true before your own data show it.`);
    assert.equal(await page.isVisible("#late"), sets.includes(late), "the star is explained when there is one");
    const words = { before: "before looking", again: "seen before", after: "after looking" }[all.when];
    await says(page, "#chosen", `Your row 1: ${all.from} to ${all.to} GeV, chosen ${words}, ${all.sigma.toFixed(1)} sigma.`);
    assert.equal((await cells(page, 1))[8], all.anywhere ? "4.9%" : "below 0.1%");
  }
  await closed(page);
  assert.equal(await page.locator("#claim button:enabled").count(), 0, "the claim is fixed");
}

export const TASK_PLAYS = [
  { name: "the study task Weigh the Z: limits, table, verdicts and sheet", page: "task-z.html", play: massOfZ },
  { name: "the task Higgs or chance: limits, table, verdicts and sheet", page: "task-higgs.html", play: higgsOrChance },
];
