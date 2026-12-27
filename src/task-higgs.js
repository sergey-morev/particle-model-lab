// The second study task: a bump in few events, and how easily chance makes one, on the events of the level Find the Higgs.
import { FOUR_LEPTON_FILES } from "./data/four-leptons.js";
import { PDG } from "./data/pdg.js";
import { FIELD } from "./physics/higgs.js";
import { anywhere, madeUp, missing, toCsv, tryWindow } from "./physics/hunt.js";
import { fourLeptonMasses, histogram } from "./physics/peak.js";
import * as format from "./ui/format.js";
import { createHistogram } from "./ui/histogram.js";
import { buttons, press } from "./ui/parts.js";
import { createSheet, rowButton, tableRow } from "./ui/sheet.js";
import { sources } from "./ui/sources.js";
import { themeSwitch } from "./ui/theme.js";

const $ = (id) => document.getElementById(id);
const MOST = 12; // rows on a sheet
const H = PDG.particles.H.mass;
const WHEN = { before: "before looking", again: "seen before", after: "after looking" };

// seed: the dice of this student's made-up events. set: 0 for the real events, else the number of the made-up set.
const fresh = () => ({ best: null, fair: null, rows: [], answer: null, claim: null, shown: false, set: 0, next: 1, seed: crypto.getRandomValues(new Uint32Array(1))[0], notes: {} });
const whole = (r) => WHEN[r?.when] && ["set", "from", "to", "inside", "sides", "luck", "sigma", "anywhere"].every((name) => Number.isFinite(r[name]));
const { now: sheet, show, keep } = createSheet({
  key: "pml-task-higgs", fresh, notes: ["why", "note1", "note2", "note3"], draw, toCsv, file: "higgs-or-chance.csv",
  whole: (kept) => kept.rows.every(whole) && (!kept.shown || kept.rows[kept.answer]),
});

let real = null; // masses in the field, once the files are here
let found = null;

const chart = createHistogram($("chart"), $("tip"), (w) => {
  [$("from").value, $("to").value] = w.map((x) => x.toFixed(1));
  measure();
});

function windowNow() {
  const [a, b] = ["from", "to"].map((id) => ($(id).value === "" ? NaN : Math.round(Number($(id).value) * 2) / 2));
  return b > a && a >= FIELD[0] && b <= FIELD[1] ? [a, b] : null;
}
const masses = () => (sheet.set ? madeUp(real.length, sheet.seed + sheet.set) : real);

function measure() {
  const window = windowNow();
  const open = sheet.rows.length > 0; // the events are shown
  const events = real && open ? masses() : [];
  chart.show({ bins: histogram(events, FIELD, 2), range: FIELD, width: 2, window, snap: 0.5, ticks: 10, first: 110, label: "Mass of the four leptons, GeV", curve: null });
  found = window && real ? tryWindow(events, window) : null;
  const predicted = sheet.best !== null && sheet.fair !== null;
  $("result").textContent = !real ? "Loading the events…"
    : !window ? "Drag across the chart to mark a window, or type its edges."
    : found.problem ?? (!open ? "The events stay hidden until you fix this window."
    : `${found.inside} events in the window, ${found.sides} in the two strips beside it. `
      + (found.sigma ? `Chance alone fills this window that well in ${format.percent(found.luck)} of cases: ${found.sigma.toFixed(1)} sigma.` : "Nothing stands out here."));
  $("write").textContent = open ? "Write it in the table" : "Fix it and show the events";
  $("write").disabled = !found || Boolean(found.problem) || !predicted || sheet.rows.length >= MOST;
  $("writeNote").textContent = !predicted ? "First answer both questions of step 1." : sheet.rows.length >= MOST ? `The sheet is full: ${MOST} rows. Take one out to go on.` : "";
}

function write() {
  const [from, to] = windowNow();
  const first = !sheet.rows.length;
  const events = masses();
  const when = !first ? "after" : sheet.seen ? "again" : "before";
  const row = first ? tryWindow(events, [from, to]) : found;
  sheet.seen = true; // stays when the sheet is emptied
  sheet.rows.push({ set: sheet.set, from, to, when, ...row, anywhere: anywhere(events, [from, to], row.luck), late: sheet.shown });
  if (sheet.set) sheet.set = ++sheet.next; // the next hunt gets new events
  show();
}

// Goes to the real events, or to the made-up set that waits for its row.
function choose(made) {
  sheet.set = made ? sheet.next : 0;
  show();
}

const chanceText = (p) => (p === 0 ? "below 0.1%" : format.percent(p));

function table() {
  $("rows").replaceChildren(...sheet.rows.map((r, i) => {
    const line = tableRow([`${i + 1}${r.late ? "*" : ""}`, r.set ? `no Higgs, set ${r.set}` : "CMS", `${r.from} to ${r.to}`, WHEN[r.when], r.inside, r.sides, format.percent(r.luck), r.sigma.toFixed(1), chanceText(r.anywhere)]);
    const last = document.createElement("td");
    if (!r.set) {
      const mine = rowButton(sheet.answer === i ? "my answer" : "choose", `Row ${i + 1} as my answer`, () => { sheet.answer = i; show(); });
      mine.setAttribute("aria-pressed", String(sheet.answer === i));
      mine.disabled = sheet.shown;
      last.append(mine);
    }
    if (i && !sheet.shown) {
      last.append(rowButton("×", `Take row ${i + 1} out`, () => {
        sheet.rows.splice(i, 1);
        if (sheet.answer === i) sheet.answer = null;
        else if (sheet.answer > i) sheet.answer--;
        show();
      }));
    }
    line.append(last);
    return line;
  }));
  $("empty").hidden = sheet.rows.length > 0;
  $("late").hidden = !sheet.rows.some((r) => r.late);
}

const CLAIMS = [["We found a new particle", "found"], ["There is a hint; it may be chance", "hint"], ["There is no new particle here", "none"]];

function compare() {
  const mine = sheet.rows[sheet.answer];
  const list = missing(sheet.rows);
  press($("claim"), (value) => value === sheet.claim);
  for (const b of $("claim").children) b.disabled = sheet.shown;
  const wait = !sheet.rows.length ? "First fix a window." : list.length ? `Still to write: ${list.join(" and ")}.` : !mine ? "Choose the row that you would publish." : !sheet.claim ? "Choose what you may write." : "";
  $("reveal").disabled = sheet.shown || Boolean(wait);
  $("chosen").textContent = mine ? `Your row ${sheet.answer + 1}: ${mine.from} to ${mine.to} GeV, chosen ${WHEN[mine.when]}, ${mine.sigma.toFixed(1)} sigma.` : "No row chosen yet.";
  if (!sheet.shown) {
    $("verdict").textContent = wait;
    return;
  }
  const none = sheet.rows.filter((r) => r.set && !r.late);
  const better = none.filter((r) => r.luck <= mine.luck).length;
  const inside = H.value >= mine.from && H.value < mine.to;
  $("verdict").textContent = `CMS, 2012: 3.2 sigma from its own four-lepton events, and 5.0 sigma together with other decays. Physicists ask for 5 before they say “discovery”. You have ${mine.sigma.toFixed(1)}. `
    + `In events without a Higgs you wrote down ${none.length} bumps, and ${better === 0 ? "none was" : better === 1 ? "one was" : `${better} were`} at least as good as this one. `
    + (mine.when === "before" ? "You fixed this window before you looked, so the chance in this window is the fair one. " : `You had seen the events before you chose this window, so the fair number is the chance anywhere: ${chanceText(mine.anywhere)}. `)
    + (mine.sigma >= 5 ? "" : sheet.claim === "found" ? "These events alone do not carry your claim. " : sheet.claim === "hint" ? mine.sigma < 1 ? "Below 1 sigma this row is not even a hint. " : "Your claim fits what these events can show. " : "Your claim says more than these events can show: too few events cannot rule a particle out. ")
    + `Many more events have settled it since. The Higgs is there, at ${format.mass(H)}, and your window ${inside ? "holds" : "misses"} it. So a thing can be true before your own data show it.`;
}

function draw() {
  const frozen = sheet.rows.length > 0;
  for (const id of ["best", "fair"]) {
    press($(id), (value) => value === sheet[id]);
    for (const b of $(id).children) b.disabled = frozen;
  }
  $("frozen").hidden = !frozen;
  $("before").hidden = frozen;
  $("after").hidden = !frozen;
  $("tryTitle").textContent = frozen ? "2. Hunt for a better bump" : "2. Fix a window before you look";
  press($("sets"), (made) => made === Boolean(sheet.set));
  $("setName").textContent = sheet.set ? `Set ${sheet.set}, made up by chance: no particle in it. After you write a row you get a new set.` : "The real events.";
  table();
  compare();
  measure();
}

const predict = (id) => (value) => { sheet[id] = value; show(); };
buttons($("best"), [["below 1 sigma", "1"], ["1 to 2 sigma", "2"], ["more than 2 sigma", "3"]], predict("best"));
buttons($("fair"), [["right", "right"], ["too small", "small"], ["too large", "large"]], predict("fair"));
buttons($("sets"), [["real, from CMS", false], ["made up, no Higgs", true]], choose);
buttons($("claim"), CLAIMS, predict("claim"));
for (const id of ["from", "to"]) $(id).addEventListener("input", measure);
$("write").addEventListener("click", write);
$("reveal").addEventListener("click", () => { sheet.shown = true; show(); });
$("dataSources").append(sources(["cms-5200", "pdg-statistics"]));
$("answerSources").append(sources(["cms-higgs", "pdg-statistics", "pdg-2026"]));
themeSwitch(() => chart.redraw());
show();
try {
  const texts = await Promise.all(FOUR_LEPTON_FILES.map(async (file) => {
    const response = await fetch(file);
    if (!response.ok) throw new Error(String(response.status));
    return response.text();
  }));
  real = texts.flatMap(fourLeptonMasses).filter((m) => m >= FIELD[0] && m < FIELD[1]);
  measure();
} catch {
  $("result").textContent = "The event files did not load. Check the connection and reload the page.";
}
