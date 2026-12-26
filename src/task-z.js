// The first study task: the mass of the Z and an honest error for it, from the events of the level Find the peak.
import { PDG } from "./data/pdg.js";
import { histogram, parseEvents, select } from "./physics/peak.js";
import { changed, distance, toCsv, weigh } from "./physics/record.js";
import * as format from "./ui/format.js";
import { createHistogram } from "./ui/histogram.js";
import { buttons, press } from "./ui/parts.js";
import { sources } from "./ui/sources.js";
import { themeSwitch } from "./ui/theme.js";

const $ = (id) => document.getElementById(id);
const KEY = "pml-task-z";
const RANGE = [60, 120];
const FILES = { muons: ["data/cms-545/Zmumu.csv", "mu"], electrons: ["data/cms-545/Zee.csv", "e"] };
const CUTS = { charges: "opposite", alone: true };
const NEEDED = 3; // rows before the published value can be shown
const MOST = 12; // rows on a sheet
const Z = PDG.particles.Z.mass;
const NOTES = ["why", "note1", "note2", "note3"];

const fresh = () => ({ counting: null, shift: null, rows: [], answer: null, error: "", shown: false, notes: {} });
let sheet = fresh();
try {
  const kept = JSON.parse(localStorage.getItem(KEY));
  const whole = (r) => FILES[r?.lepton] && ["events", "from", "to", "mass", "counting", "shift"].every((name) => Number.isFinite(r[name]));
  if (Array.isArray(kept?.rows) && kept.rows.every(whole) && (!kept.shown || kept.rows[kept.answer])) sheet = { ...fresh(), ...kept };
} catch { /* storage closed or damaged: start with an empty sheet */ }
function keep() {
  try {
    localStorage.setItem(KEY, JSON.stringify(sheet));
    $("kept").textContent = "Kept in this browser only. Nothing is sent anywhere.";
  } catch {
    $("kept").textContent = "This browser keeps nothing: print the sheet before you close the page.";
  }
}

let lepton = "muons";
let events = 1000;
let found = null;
const loaded = {};

const chart = createHistogram($("chart"), $("tip"), (w) => {
  [$("from").value, $("to").value] = w.map((x) => x.toFixed(1));
  measure();
});

function windowNow() {
  const [a, b] = ["from", "to"].map((id) => ($(id).value === "" ? NaN : Math.round(Number($(id).value) * 10) / 10));
  return b - a >= 1 && a >= RANGE[0] && b <= RANGE[1] ? [a, b] : null;
}

function measure() {
  const all = loaded[lepton];
  const window = windowNow();
  const masses = all ? select(all.slice(0, events), CUTS).map((e) => e.mass) : [];
  chart.show({ bins: histogram(masses, RANGE, 1), range: RANGE, width: 1, window, snap: 0.1, ticks: 10, label: `Mass of the pair of ${lepton}, GeV`, curve: null });
  found = window && all ? weigh(masses, window, RANGE) : null;
  const predicted = sheet.counting !== null && sheet.shift !== null;
  $("result").textContent = !all ? "Loading the events…"
    : !window ? "Drag across the chart to mark a window around the peak, or type its edges."
    : found.problem ?? `Mass: ${found.mass.toFixed(2)} GeV. Counting error: ${found.counting.toFixed(3)} GeV. Moving the window by 1 GeV changes the mass by up to ${found.shift.toFixed(2)} GeV.`;
  $("write").disabled = !found || Boolean(found.problem) || !predicted || sheet.rows.length >= MOST;
  $("writeNote").textContent = !predicted ? "First answer both questions of step 1." : sheet.rows.length >= MOST ? `The sheet is full: ${MOST} rows. Take one out to go on.` : "";
  press($("leptons"), (value) => value === lepton);
  press($("sizes"), (value) => value === events);
}

function button(text, label, onClick) {
  const b = Object.assign(document.createElement("button"), { type: "button", textContent: text });
  b.setAttribute("aria-label", label);
  b.addEventListener("click", onClick);
  return b;
}

function table() {
  $("rows").replaceChildren(...sheet.rows.map((r, i) => {
    const line = document.createElement("tr");
    const cells = [`${i + 1}${r.late ? "*" : ""}`, r.lepton, r.events.toLocaleString("en-US"), `${r.from} to ${r.to}`, r.mass.toFixed(2), r.counting.toFixed(3), r.shift.toFixed(2), changed(r, sheet.rows[i - 1]).join(", ")];
    line.append(...cells.map((text) => Object.assign(document.createElement("td"), { textContent: text })));
    const last = document.createElement("td");
    const mine = button(sheet.answer === i ? "my answer" : "choose", `Row ${i + 1} as my answer`, () => { sheet.answer = i; show(); });
    mine.setAttribute("aria-pressed", String(sheet.answer === i));
    mine.disabled = sheet.shown;
    last.append(mine);
    if (!sheet.shown) {
      last.append(button("×", `Take row ${i + 1} out`, () => {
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

const uncertainty = () => Number(sheet.error);

function compare() {
  const mine = sheet.rows[sheet.answer];
  const missing = sheet.rows.length < NEEDED ? `Write at least ${NEEDED} rows first.` : !mine ? "Choose the row that is your answer." : !(uncertainty() > 0) ? "Write your own uncertainty, larger than zero." : "";
  $("error").disabled = sheet.shown;
  $("reveal").disabled = sheet.shown || Boolean(missing);
  $("chosen").textContent = mine ? `Your mass: ${mine.mass.toFixed(2)} GeV, from row ${sheet.answer + 1}.` : "No row chosen yet.";
  if (!sheet.shown) {
    $("verdict").textContent = missing;
    return;
  }
  const { off, times } = distance(mine.mass, uncertainty(), Z.value);
  $("verdict").textContent = `Published: ${format.mass(Z)}. Yours: ${mine.mass.toFixed(2)} ± ${sheet.error} GeV. You are ${Math.abs(off).toFixed(2)} GeV ${off < 0 ? "below" : "above"}: ${times.toFixed(1)} times your uncertainty, and ${distance(mine.mass, mine.counting, Z.value).times.toFixed(1)} times the counting error alone. `
    + (times <= 2 ? "Your uncertainty covers the gap. Say in step 4 what it is made of." : "Your uncertainty does not cover the gap. That is no failed task: something is missing in it. Step 4 asks what.");
}

function show() {
  const frozen = sheet.rows.length > 0;
  for (const id of ["counting", "shift"]) {
    press($(id), (value) => value === sheet[id]);
    for (const b of $(id).children) b.disabled = frozen;
  }
  $("frozen").hidden = !frozen;
  for (const id of NOTES) {
    if ($(id).value !== (sheet.notes[id] ?? "")) $(id).value = sheet.notes[id] ?? "";
    $(id).nextElementSibling.textContent = $(id).value || "(empty)";
  }
  if ($("error").value !== sheet.error) $("error").value = sheet.error;
  $("save").disabled = !sheet.rows.length;
  $("again").textContent = "Start again";
  table();
  compare();
  measure();
  keep();
}

async function load(name) {
  if (loaded[name]) return measure();
  measure();
  const [file, mass] = FILES[name];
  try {
    const response = await fetch(file);
    if (!response.ok) throw new Error(String(response.status));
    loaded[name] = parseEvents(await response.text(), PDG.particles[mass].mass.value);
    measure();
  } catch {
    if (lepton === name) $("result").textContent = "The event file did not load. Check the connection and reload the page.";
  }
}

const predict = (id) => (value) => { sheet[id] = value; show(); };
buttons($("counting"), [["stay the same", "same"], ["get about 3 times smaller", "3"], ["get 10 times smaller", "10"]], predict("counting"));
buttons($("shift"), [["yes, just as much", "yes"], ["no, hardly", "no"]], predict("shift"));
buttons($("leptons"), Object.keys(FILES).map((name) => [name, name]), (name) => { lepton = name; load(name); });
buttons($("sizes"), [1000, 2000, 5000, 10000].map((n) => [n.toLocaleString("en-US"), n]), (n) => { events = n; measure(); });
for (const id of ["from", "to"]) $(id).addEventListener("input", measure);
$("write").addEventListener("click", () => {
  const [from, to] = windowNow();
  sheet.rows.push({ lepton, events, from, to, ...found, late: sheet.shown });
  show();
});
$("error").addEventListener("input", () => { sheet.error = $("error").value; compare(); keep(); });
$("reveal").addEventListener("click", () => { sheet.shown = true; show(); });
for (const id of NOTES) $(id).addEventListener("input", () => { sheet.notes[id] = $(id).value; $(id).nextElementSibling.textContent = $(id).value || "(empty)"; keep(); });
$("print").addEventListener("click", () => print());
$("save").addEventListener("click", () => {
  const url = URL.createObjectURL(new Blob([toCsv(sheet.rows)], { type: "text/csv" }));
  Object.assign(document.createElement("a"), { href: url, download: "mass-of-the-z.csv" }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
$("again").addEventListener("click", () => {
  if ($("again").textContent === "Start again") $("again").textContent = "Empty the whole sheet?";
  else { sheet = fresh(); show(); }
});
$("dataSources").append(sources(["cms-545", "cms-wz", "pdg-statistics"]));
$("answerSources").append(sources(["pdg-2026", "blind"]));
themeSwitch(() => chart.redraw());
show();
load(lepton);
