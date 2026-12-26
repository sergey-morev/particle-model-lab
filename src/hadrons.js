import { MOST, TASKS } from "./data/hadron-model.js";
import { bare, charge, forbidden, leftOver, measured, predicted, spinOf } from "./physics/hadrons.js";
import * as format from "./ui/format.js";
import { createBag, createBars, letter } from "./ui/hadrons.js";
import { buttons, list, press } from "./ui/parts.js";
import { sources } from "./ui/sources.js";
import { themeSwitch } from "./ui/theme.js";

const $ = (id) => document.getElementById(id);
const drawings = [createBag($("bag")), createBars($("masses"))];
const [bagView, barsView] = drawings;
const HALF = { 0: "0", 1: "1", "1/2": "½", "3/2": "3/2" };
const done = new Set();

let quarks = [..."uud"];
let aligned = false;
let task = null;

const names = (found) => found.map((h) => `${h.anti ? "anti-" : ""}${h.word}${h.anti ? "" : `, ${h.sign}`}`).join(" or ");
const mev = (x) => `${format.number(x)} MeV`;
const big = (text) => text[0].toUpperCase() + text.slice(1);

function weighs({ mass, sign }) {
  if (mass.limit === "range") return `about ${mev(1000 * mass.value)}`;
  return mass.text ? format.mass(mass) : `${mev(1000 * mass.value)} (${sign} lies just below D⁰ and D*⁺)`;
}
const lives = (h) => (h.life ? `, lives ${format.time(h.life.value)}` : h.sign === "p" ? ", never seen to decay" : "");

const NEED = { 1: "Add an antiquark, or two more quarks.", 2: "Add one quark, or two antiquarks." };

function story(found) {
  const over = leftOver(quarks);
  if (!quarks.length) return ["An empty bag", "Add quarks and antiquarks. A bag holds up to five.", ""];
  if (over) {
    const lone = quarks.length === 1 ? "No quark was ever seen alone." : "Such a bag was never seen alone.";
    return ["Not allowed: colour is left over", `${lone} A string of gluons would reach out of the bag until it finds partners. The charge shows it too: ${format.charge(charge(quarks))} is not a whole number.`, quarks.length < MOST ? NEED[over] : "Take something out."];
  }
  if (forbidden(quarks, aligned)) return ["Not with these spins", "In the lowest state three equal quarks must have all spins the same way. So this bag has no version with spin ½.", "Turn the spins the same way."];
  if (found.length) {
    const other = quarks.length < 4 && !forbidden(quarks, !aligned) ? measured(quarks, !aligned) : [];
    const more = other.length ? `Turn the spins and the same quarks make ${other.map((h) => `${h.anti ? "anti-" : ""}${h.word} (${weighs(h)})`).join(" or ")}.` : "";
    const kind = quarks.length === 2 ? "A meson: a quark and an antiquark." : quarks.length === 3 ? `${found[0].anti ? "An antibaryon: three antiquarks" : "A baryon: three quarks"}.` : "An exotic hadron, with more than three quarks. How its quarks are arranged is still open.";
    const mix = found.length > 1 ? (quarks.length === 2 ? "Several mesons share this pair, because neutral pairs mix." : "Two particles have these quarks and this spin: in one the two lightest quarks have opposite spins, in the other the same.") : "";
    return [big(names(found)), [kind, mix].filter(Boolean).join(" "), more];
  }
  if (quarks.length > 3) return ["Allowed by colour", "The colours cancel. But this page knows only two hadrons with more than three quarks: c c ū d̄ and u u d c c̄.", ""];
  return ["Allowed, but PDG gives no mass", `The colours cancel, so this hadron can exist. The PDG database of 2026 has no measured mass for it.`, predicted(quarks, aligned).length ? "The model says what it should weigh." : ""];
}

function rows(found) {
  const whole = quarks.length && !leftOver(quarks);
  const model = predicted(quarks, aligned);
  return [
    ["Quarks", quarks.map(letter).join(" ") || "none"],
    ["Charge", format.charge(charge(quarks))],
    ...(whole && !forbidden(quarks, aligned) ? [["Spin", quarks.length > 3 ? "not measured" : `${HALF[spinOf(quarks, aligned)]}${found[0]?.spinUnknown ? ", as expected; not measured yet" : ""}`]] : []),
    ...found.map((h) => [h.anti ? `Anti-${h.sign}` : h.sign, weighs(h) + lives(h)]),
    ...(model.length ? [["Model", model.map((m) => mev(m.mass)).join(" or ")]] : []),
    ...model.map((m, i) => [model.length > 1 ? `Model, ${i ? "second" : "first"}` : "In the model", `quarks ${mev(m.own)}, spins ${signed(m.spins)}${m.binding ? `, binding ${signed(m.binding)}` : ""}`]),
  ];
}
const signed = (x) => `${x < 0 ? "−" : "+"}${mev(Math.abs(x))}`;

function show() {
  const found = quarks.length && !leftOver(quarks) && !forbidden(quarks, aligned) ? measured(quarks, aligned) : [];
  const built = { quarks, found, charge: charge(quarks) };
  if (task?.fits(built)) done.add(task);
  buttons($("inside"), quarks.map((q, i) => [letter(q), i]), (i) => { quarks = quarks.filter((_, j) => j !== i); show(); });
  for (const b of $("inside").children) b.setAttribute("aria-label", `Take out ${letter(quarks[b.choice])}`);
  for (const box of ["quarks", "antiquarks"]) for (const b of $(box).children) b.disabled = quarks.length === MOST;
  for (const b of $("spins").children) b.disabled = quarks.length !== 2 && quarks.length !== 3;
  press($("spins"), (value) => value === aligned);
  press($("tasks"), (t) => t === task);
  for (const b of $("tasks").children) b.textContent = `${done.has(b.choice) ? "✓ " : ""}${b.choice.name}`;
  $("ask").textContent = task ? `${task.ask}${task.fits(built) ? " Done!" : ""}` : `Pick a task, or play. Built so far: ${done.size} of ${TASKS.length}.`;
  const [title, text, more] = story(found);
  $("storyTitle").textContent = title;
  $("storyText").textContent = text;
  $("storyMore").textContent = more;
  list($("numbers"), rows(found));
  const arrows = quarks.length === 2 || quarks.length === 3 ? quarks.map((_, i) => aligned || i < quarks.length - 1) : null;
  bagView.show({ quarks, spins: arrows, open: leftOver(quarks) > 0 });
  $("bag").setAttribute("aria-label", `${quarks.map(letter).join(" ") || "Empty bag"}. ${title}.`);
  const model = predicted(quarks, aligned);
  const bars = [
    { name: "Quarks alone (PDG)", mass: bare(quarks), paint: "quark", text: "no quarks" },
    { name: model.length > 1 ? "Model, first" : "Model", mass: model[0]?.mass, paint: "accent", text: "no formula for this bag" },
    { name: found.length > 1 ? `Measured, ${found[0].anti ? "anti-" : ""}${found[0].sign}` : "Measured", mass: found[0] && 1000 * found[0].mass.value, paint: "force", text: "nothing measured" },
  ];
  barsView.show(bars);
  $("masses").setAttribute("aria-label", bars.map((b) => `${b.name}: ${b.mass ? mev(b.mass) : b.text}`).join(". "));
}

const add = (q) => { if (quarks.length < MOST) quarks = [...quarks, q]; show(); };
buttons($("quarks"), [..."udscb"].map((q) => [letter(q), q]), add);
buttons($("antiquarks"), [..."UDSCB"].map((q) => [letter(q), q]), add);
buttons($("spins"), [["Not all the same way", false], ["All the same way", true]], (value) => { aligned = value; show(); });
buttons($("tasks"), TASKS.map((t) => [t.name, t]), (t) => { task = t === task ? null : t; if (task) quarks = []; show(); });
$("empty").addEventListener("click", () => { quarks = []; show(); });
$("badge").append(sources(["pdg-quark-model", "pdg-qcd"]));
$("massSources").append(sources(["pdg-2026", "pdg-light-quarks", "karliner-rosner"]));
themeSwitch(() => drawings.forEach((d) => d.redraw()));
addEventListener("resize", () => drawings.forEach((d) => d.redraw()));
show();
