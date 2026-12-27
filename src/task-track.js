// The third study task: three unknown tracks, read with an uncertainty and named without hints, in the chamber of Read a track.
import { KINDS } from "./data/chamber.js";
import { count, momentum, radius } from "./physics/chamber.js";
import { HALVES, TRACKS, judge, momentumOf, toCsv, tracks } from "./physics/reading.js";
import { BEND, CURVES, createChamber, createMap } from "./ui/chamber.js";
import * as format from "./ui/format.js";
import { buttons, press } from "./ui/parts.js";
import { createSheet, tableRow } from "./ui/sheet.js";
import { sources } from "./ui/sources.js";
import { themeSwitch } from "./ui/theme.js";

const $ = (id) => document.getElementById(id);
const drawings = [createChamber($("chamber")), createMap($("map"))];
const [chamberView, mapView] = drawings;
const SIDES = Object.keys(HALVES);
const WAYS = { up: "up", down: "down", open: "cannot tell" };
const nameOf = (id) => (id === "open" ? "cannot tell" : `${KINDS[id].name.toLowerCase()}${id === "p" ? "" : ` ${KINDS[id].sign}`}`);
const withArticle = (id) => `${/^[aeiou]/i.test(nameOf(id)) ? "an" : "a"} ${nameOf(id)}`;
const rounded = (x) => format.number(Number(x.toPrecision(3)));
const cm = ([tight, wide]) => `${rounded(tight)} to ${rounded(wide)}`;
const mev = (p) => format.number(Number(p.toPrecision(2)));

// The dice of the sheet decide its tracks, so only the seed is kept. A draft is a track that is being read.
const empty = () => ({ upper: null, lower: null, way: null, name: null });
const fresh = () => ({ alike: null, twin: null, rows: [], drafts: Array.from({ length: TRACKS }, empty), at: 0, half: "upper", shown: false, seed: crypto.getRandomValues(new Uint32Array(1))[0], notes: {} });
const range = (r) => Array.isArray(r) && r.length === 2 && r.every(Number.isFinite);
const read = (r) => range(r?.upper) && range(r.lower) && WAYS[r.way] && (r.name === "open" || KINDS[r.name]);
const { now: sheet, show } = createSheet({
  key: "pml-task-track", fresh, notes: ["why", "note1", "note2", "note3"], draw, toCsv, file: "three-tracks.csv",
  whole: (kept) => kept.rows.every((r) => read(r) && range(r.drops)) && Number.isFinite(kept.seed) && kept.drafts?.length === TRACKS && (!kept.shown || kept.rows.length === TRACKS),
});

let made = { seed: null };
const track = (i = sheet.at) => {
  if (made.seed !== sheet.seed) made = { seed: sheet.seed, list: tracks(sheet.seed) };
  return made.list[i];
};
const draft = () => sheet.drafts[sheet.at];
const written = (i) => sheet.rows.find((r) => r.track === i + 1);

// The picture, the circles and the map for the track on the table.
function picture(fly) {
  const [now, mine] = [track(), draft()];
  const reach = mine[sheet.half];
  chamberView.show({ track: now, half: now[sheet.half], reach, flown: sheet.shown }, fly);
  mapView.show({ curves: CURVES, points: SIDES.filter((side) => mine[side]).map((side) => ({ name: HALVES[side], p: momentumOf(mine[side], now.field), range: mine[side].map((r) => momentum(r, now.field)), ...count(now[side]) })) });
  $("setName").textContent = `Track ${sheet.at + 1}, in a field of ${now.field} T.`;
  for (const [id, i] of [["tight", 0], ["wide", 1]]) {
    $(id).value = reach ? BEND.write(reach[i]) : 0.5;
    $(id).disabled = sheet.shown;
    $(`${id}Text`).textContent = reach ? `${rounded(reach[i])} cm` : "not set";
    $(id).setAttribute("aria-valuetext", $(`${id}Text`).textContent);
  }
  const bends = SIDES.map((side) => `${rounded(radius(now[side].middle.p, now.field))} cm ${HALVES[side]} the lead`);
  $("chamber").setAttribute("aria-label", `Track ${sheet.at + 1} crosses the lead plate. True radius of the bend: ${bends.join(", ")}.${sheet.shown ? ` It was ${withArticle(now.kind)}, flying ${now.up ? "up" : "down"}.` : ""}`);
  $("result").textContent = SIDES.map((side) => {
    const { density, error } = count(now[side]);
    const drops = `drops ${density.toFixed(1)} ± ${Math.max(0.1, error).toFixed(1)} times a fast particle`;
    const title = `${side === "upper" ? "Above" : "Below"} the lead: `;
    return title + (mine[side] ? `p = 3 × ${now.field} T × ${cm(mine[side])} cm = ${mine[side].map((r) => mev(momentum(r, now.field))).join(" to ")} MeV, ${drops}.` : `bend not measured yet, ${drops}.`);
  }).join("\n");
}

function table() {
  const drops = (n) => n.toFixed(1);
  $("rows").replaceChildren(...sheet.rows.map((r) => tableRow([r.track, r.field, cm(r.upper), cm(r.lower), ...SIDES.map((side) => mev(momentumOf(r[side], r.field))), ...r.drops.map(drops), WAYS[r.way], nameOf(r.name)])));
  $("empty").hidden = sheet.rows.length > 0;
}

// What a row is worth, in words.
function verdict(row) {
  const now = track(row.track - 1);
  const found = judge(row, now);
  const real = SIDES.map((side) => `${rounded(found.bends[side])} cm ${HALVES[side]}`).join(" and ");
  const name = { right: "The name is right.", sign: `You wrote ${nameOf(row.name)}: the right mass, but the wrong charge.`, wrong: `You wrote ${nameOf(row.name)}: the drops do not fit.`, open: "You left the name open." }[found.name];
  const way = {
    right: found.shown ? "The direction is right, and your two ranges show it." : "The direction is right, but your two ranges overlap: the bend alone did not show it.",
    wrong: found.shown === row.way ? "The direction is wrong: one of your ranges misled you." : "The direction is wrong, and your ranges did not show it.",
    open: found.shown ? "You left the direction open, though your ranges do not overlap: the tighter bend comes after the lead." : "You left the direction open, and that fits: your two ranges overlap.",
  }[found.way];
  const held = found.held.length === 2 ? "your ranges hold both" : found.held.length ? `only your range ${HALVES[found.held[0]]} the lead holds it` : "your ranges hold neither";
  return `It was ${withArticle(now.kind)}, flying ${found.truth.way}. ${name} ${way} ${found.clash ? "Your name and your direction contradict each other: such a particle would bend the other way. " : ""}True radii: ${real}; ${held}.`;
}

function draw(fly) {
  const frozen = sheet.rows.length > 0;
  for (const id of ["alike", "twin"]) {
    press($(id), (value) => value === sheet[id]);
    for (const b of $(id).children) b.disabled = frozen;
  }
  $("frozen").hidden = !frozen;
  const mine = draft();
  press($("tracks"), (i) => i === sheet.at);
  press($("halves"), (side) => side === sheet.half);
  for (const id of ["way", "name"]) {
    press($(id), (value) => value === mine[id]);
    for (const b of $(id).children) b.disabled = sheet.shown;
  }
  const predicted = sheet.alike !== null && sheet.twin !== null;
  const exact = SIDES.find((side) => mine[side] && mine[side][0] === mine[side][1]);
  const lacks = !predicted ? "First answer both questions of step 1."
    : SIDES.some((side) => !mine[side]) ? `Measure the bend ${HALVES[SIDES.find((side) => !mine[side])]} the lead.`
    : exact ? `No fit is exact: give a tightest and a widest circle ${HALVES[exact]} the lead.`
    : !mine.way ? "Say which way it flew, or that you cannot tell."
    : !mine.name ? "Name the particle, or say that you cannot tell." : "";
  const row = written(sheet.at);
  const same = row && [...SIDES, "way", "name"].every((id) => String(row[id]) === String(mine[id]));
  $("write").textContent = row ? "Write it again" : "Write it in the table";
  $("write").disabled = sheet.shown || Boolean(lacks) || same;
  $("writeNote").textContent = sheet.shown ? "The answers are open, so the table is closed." : lacks || (same ? `Track ${sheet.at + 1} is in the table.` : row ? "Changed, but not yet in the table." : "");
  table();
  const left = TRACKS - sheet.rows.length;
  $("reveal").disabled = sheet.shown || left > 0;
  $("wait").textContent = left ? `Still to write: ${left} ${left === 1 ? "track" : "tracks"}.` : "";
  $("verdict").replaceChildren(...(sheet.shown ? sheet.rows.map((r) => Object.assign(document.createElement("li"), { textContent: verdict(r) })) : []));
  picture(fly === true);
}

const set = (id) => (value) => { sheet[id] = value; show(); };
buttons($("alike"), [["mass", "mass"], ["momentum", "momentum"], ["speed", "speed"]], set("alike"));
buttons($("twin"), [["yes", "yes"], ["no", "no"]], set("twin"));
buttons($("tracks"), Array.from({ length: TRACKS }, (_, i) => [`Track ${i + 1}`, i]), (i) => { [sheet.at, sheet.half] = [i, "upper"]; show(); if (sheet.shown) picture(true); });
buttons($("halves"), SIDES.map((side) => [side === "upper" ? "Above the lead" : "Below the lead", side]), set("half"));
buttons($("way"), Object.entries(WAYS).map(([id, name]) => [name, id]), (value) => { draft().way = value; show(); });
buttons($("name"), [...Object.keys(KINDS), "open"].map((id) => [nameOf(id), id]), (value) => { draft().name = value; show(); });
for (const [id, i] of [["tight", 0], ["wide", 1]]) {
  // The first move sets both circles; later one pushes the other along, so the tightest never passes the widest.
  $(id).addEventListener("input", () => {
    const r = BEND.read(Number($(id).value));
    const old = draft()[sheet.half] ?? [r, r];
    draft()[sheet.half] = i ? [Math.min(old[0], r), r] : [r, Math.max(old[1], r)];
    show();
  });
}
$("write").addEventListener("click", () => {
  const [now, mine] = [track(), draft()];
  const row = { track: sheet.at + 1, field: now.field, ...structuredClone(mine), drops: SIDES.map((side) => count(now[side]).density) };
  sheet.rows = [...sheet.rows.filter((r) => r.track !== row.track), row].sort((a, b) => a.track - b.track);
  const next = sheet.drafts.findIndex((_, i) => !written(i));
  if (next >= 0) [sheet.at, sheet.half] = [next, "upper"];
  show();
});
$("reveal").addEventListener("click", () => { sheet.shown = true; show(); picture(true); });
$("dataSources").append(sources(["pdg-matter", "pdg-air", "pdg-lead"]));
$("answerSources").append(sources(["pdg-matter", "positron-review"]));
themeSwitch(() => drawings.forEach((d) => d.redraw()));
addEventListener("resize", () => drawings.forEach((d) => d.redraw()));
show();
