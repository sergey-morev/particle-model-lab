import { CHANNELS, channelLabel } from "../data/channels.js";
import { PDG } from "../data/pdg.js";
import { species } from "../data/species.js";
import { LAUNCH, PARTON, meanLife } from "../physics/decay.js";
import * as format from "./format.js";
import { sources } from "./sources.js";

const el = (tag, text, className) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
};

function lifeText(tile) {
  const known = PDG.particles[tile.key];
  if (known?.lifeFromWidth) return `${format.time(known.lifeFromWidth)} (from its width)`;
  if (meanLife(tile.id)) return format.time(meanLife(tile.id));
  if (tile.key === "e") return `stable; measured above ${format.power(Math.floor(Math.log10(known.life.value / (365.25 * 86400))))} years`;
  return tile.group === "quark" || tile.key === "g" ? "not seen free" : "no decay seen";
}

export function facts(root, tile, id) {
  const s = species(id);
  root.replaceChildren();
  const title = el("h2", `${s.name} `);
  title.append(el("small", (id < 0 ? "anti-" : "") + tile.title));
  const list = el("dl");
  const known = PDG.particles[tile.key];
  for (const [name, value] of [["Mass", format.mass(known?.mass)], ["Charge", format.charge(s.charge)], ["Spin", tile.spin], ["Mean life", lifeText(tile)]]) {
    list.append(el("dt", name), el("dd", value));
  }
  root.append(title, list, el("p", tile.seen), sources(tile.refs));
}

export function outcome(root, event) {
  const s = species(event.id);
  let text;
  if (event.life !== null) {
    text = `Lived ${format.time(event.life)} and decayed: ${s.name} → ${channelLabel(event.id, event.channel)}.`;
    if (Math.abs(event.id) === 6) text = `Made with its partner. ${text}`;
    const later = event.story.slice(1).map((s) => `${species(s.id).name} → ${channelLabel(s.id, s.channel)}`);
    if (later.length) text += ` Then ${later.join("; ")}.`;
  } else if (s.kind === "quark") text = `Made as a pair with its antiparticle, ${PARTON} GeV each. ${event.tracks.length} particles reached the detector; no free quark among them.`;
  else if (s.kind === "gluon") text = `Two gluons, ${PARTON} GeV each. ${event.tracks.length} particles reached the detector; no free gluon among them.`;
  else if (s.kind === "neutrino") text = `Launched with ${LAUNCH} GeV. It crossed everything and left no trace.`;
  else text = `Launched with ${LAUNCH} GeV. It does not decay; the detector stops it.`;
  root.textContent = text;
}

// Counts against the published fractions. counts: Map from channel to number of drops.
export function tally(root, id, counts) {
  root.replaceChildren();
  const channels = CHANNELS[Math.abs(id)];
  const n = [...counts.values()].reduce((s, x) => s + x, 0);
  if (!channels) return;
  root.append(el("h3", `Your drops: ${n}`));
  const table = el("table");
  const head = el("tr");
  head.append(el("th", "Decays into"), el("th", "Yours"), el("th", "Published"));
  table.append(head);
  const total = channels.reduce((s, c) => s + c.p, 0);
  for (const c of channels) {
    const row = el("tr");
    const mine = (counts.get(c) ?? 0) / (n || 1);
    const bar = el("td", channelLabel(id, c), "bar");
    bar.style.setProperty("--mine", mine);
    bar.style.setProperty("--theirs", c.p / total);
    const published = c.rest ? `${format.percent(c.p)} left over` : c.about ? "about 100%" : format.percent(c.p);
    row.append(bar, el("td", n ? format.percent(mine) : "–"), el("td", published));
    table.append(row);
  }
  root.append(table);
}
