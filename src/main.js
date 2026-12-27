import { species } from "./data/species.js";
import { TILES } from "./data/table.js";
import { chooseChannel, drop, meanLife } from "./physics/decay.js";
import { makeRng } from "./physics/rng.js";
import { facts, outcome, tally } from "./ui/panel.js";
import { sources } from "./ui/sources.js";
import { themeSwitch } from "./ui/theme.js";
import { createView } from "./ui/view.js";
import { createVisual } from "./ui/visual.js";

const $ = (id) => document.getElementById(id);
const rng = makeRng(crypto.getRandomValues(new Uint32Array(1))[0]);
const canvas = $("detector");
const view = createView(canvas);
const visual = createVisual($("visual"), sources);
const counts = new Map(); // particle id -> Map(channel -> drops)
let antimatter = false;
let current = null;

const idOf = (tile) => (antimatter && species(-tile.id).name !== species(tile.id).name ? -tile.id : tile.id);
const countsOf = (id) => counts.get(id) ?? counts.set(id, new Map()).get(id);
const count = (id, channel) => countsOf(id).set(channel, (countsOf(id).get(channel) ?? 0) + 1);

function launch(tile) {
  const id = idOf(tile);
  const event = drop(id, rng);
  if (current?.id !== id) visual.show(id, species(id).name);
  current = { tile, id };
  // The wait on the screen follows the drawn lifetime: twice as long-lived waits twice as long, up to 2.5 s.
  const wait = event.life === null ? 250 : Math.min(2500, (700 * event.life) / meanLife(id));
  if (event.channel) count(id, event.channel);
  const scene = view.show(event, wait, rng);
  facts($("facts"), tile, id);
  outcome($("outcome"), event);
  $("missing").textContent = scene.missing > 1e-3 ? `Missing momentum (the arrow): ${Number(scene.missing.toPrecision(2))} GeV. The neutrinos took it.` : "";
  tally($("tally"), id, countsOf(id));
  $("again").hidden = false;
  $("hundred").hidden = !event.channel;
  $("hint").hidden = true;
  for (const b of $("table").children) b.setAttribute("aria-pressed", String(b.tile === tile));
}

function hundred() {
  for (let i = 0; i < 100; i++) count(current.id, chooseChannel(current.id, rng));
  tally($("tally"), current.id, countsOf(current.id));
}

function drawTable() {
  $("table").replaceChildren(...TILES.map((tile) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = `tile ${tile.group}`;
    b.tile = tile;
    const symbol = document.createElement("b");
    symbol.textContent = species(idOf(tile)).name;
    const name = document.createElement("span");
    name.textContent = tile.title;
    b.append(symbol, name);
    b.style.gridArea = `p${tile.id}`;
    b.setAttribute("aria-pressed", String(current?.tile === tile));
    b.addEventListener("pointerdown", (e) => startDrag(e, b));
    b.addEventListener("click", () => { if (!b.dragged) launch(tile); });
    return b;
  }));
}

// A tap drops the particle at once; a drag carries it to the detector.
function startDrag(down, button) {
  button.dragged = false;
  const ghost = $("ghost");
  const over = (e) => {
    const box = canvas.getBoundingClientRect();
    return e.clientX > box.left && e.clientX < box.right && e.clientY > box.top && e.clientY < box.bottom;
  };
  const move = (e) => {
    if (e.pointerId !== down.pointerId) return;
    if (!button.dragged && Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) < 8) return;
    button.dragged = true;
    ghost.hidden = false;
    ghost.textContent = species(idOf(button.tile)).name;
    ghost.style.transform = `translate(${e.clientX}px, ${e.clientY}px) translate(-50%, -50%)`;
    canvas.classList.toggle("ready", over(e));
  };
  const end = (e) => {
    if (e.pointerId !== down.pointerId) return;
    removeEventListener("pointermove", move);
    removeEventListener("pointerup", end);
    removeEventListener("pointercancel", end);
    ghost.hidden = true;
    canvas.classList.remove("ready");
    if (button.dragged && e.type === "pointerup" && over(e)) launch(button.tile);
  };
  addEventListener("pointermove", move);
  addEventListener("pointerup", end);
  addEventListener("pointercancel", end);
}

$("again").addEventListener("click", () => launch(current.tile));
$("hundred").addEventListener("click", hundred);
$("invisible").addEventListener("change", (e) => view.setInvisible(e.target.checked));
$("antimatter").addEventListener("change", (e) => {
  antimatter = e.target.checked;
  drawTable();
});
themeSwitch(() => {
  view.retheme();
  visual.redraw();
});
addEventListener("resize", visual.redraw);
// The guide opens from the header, and from the other pages and README by the address with ?how.
$("howButton").addEventListener("click", () => $("how").showModal());
if (new URLSearchParams(location.search).has("how")) $("how").showModal();
drawTable();
