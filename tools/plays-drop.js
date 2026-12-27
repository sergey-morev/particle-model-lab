// Plays the first level like a student: drops all 17 particles and their antiparticles, and compares what the page says
// and draws with the conservation laws and with PDG 2026. The numbers are typed as the PDG database prints them.
import assert from "node:assert/strict";
import { chart, numbersIn, rows, says } from "./plays-events.js";
import { close } from "./plays.js";

const HBAR = 6.582119569e-25; // GeV s, CODATA 2022
// Tile: name, antiparticle, charge in thirds, spin, mass, mean life in seconds or what the page says instead of one.
const TILES = {
  up: ["u", "ū", 2, "1/2", "2.16 ± 0.07 MeV", "not seen free"], charm: ["c", "c̄", 2, "1/2", "1.2729 ± 0.0045 GeV", "not seen free"],
  top: ["t", "t̄", 2, "1/2", "172.60 ± 0.27 GeV", HBAR / 1.42], down: ["d", "d̄", -1, "1/2", "4.70 ± 0.07 MeV", "not seen free"],
  strange: ["s", "s̄", -1, "1/2", "92.9 ± 0.7 MeV", "not seen free"], bottom: ["b", "b̄", -1, "1/2", "4.186 ± 0.006 GeV", "not seen free"],
  gluon: ["g", "g", 0, "1", "0 (in theory)", "not seen free"], photon: ["γ", "γ", 0, "1", "0; measured below 10⁻¹⁸ eV", "no decay seen"],
  Higgs: ["H", "H", 0, "0", "125.13 ± 0.11 GeV", HBAR / 0.003], "Z boson": ["Z", "Z", 0, "1", "91.1879 ± 0.0020 GeV", HBAR / 2.4955],
  "W boson": ["W⁺", "W⁻", 3, "1", "80.3625 ± 0.0077 GeV", HBAR / 2.14],
  electron: ["e⁻", "e⁺", -3, "1/2", "0.51099895069 ± 0.00000000016 MeV", "stable; measured above 10²⁸ years"],
  muon: ["μ⁻", "μ⁺", -3, "1/2", "105.6583755 ± 0.0000023 MeV", 2.1969811e-6], tau: ["τ⁻", "τ⁺", -3, "1/2", "1776.93 ± 0.09 MeV", 2.903e-13],
  "e neutrino": ["νe", "ν̄e", 0, "1/2", "below 0.45 eV", "no decay seen"], "μ neutrino": ["νμ", "ν̄μ", 0, "1/2", "below 0.45 eV", "no decay seen"],
  "τ neutrino": ["ντ", "ν̄τ", 0, "1/2", "below 0.45 eV", "no decay seen"],
};
// Published shares in percent, in the order of the page; the last line of the tau and the Higgs is what is left over.
const SHARES = {
  top: { "W⁺ b": 100 }, muon: { "e⁻ ν̄e νμ": 100 },
  "Z boson": { "quarks → two jets": 69.911, "neutrinos: invisible": 20, "τ⁺ τ⁻": 3.3696, "μ⁺ μ⁻": 3.3662, "e⁺ e⁻": 3.3632 },
  "W boson": { "quarks → two jets": 67.41, "τ⁺ ντ": 11.38, "e⁺ νe": 10.71, "μ⁺ νμ": 10.63 },
  Higgs: { "b b̄ → two jets": 53, "W W*": 25.7, "τ⁺ τ⁻": 6, "Z Z*": 2.8, "Z γ": 0.34, "2γ": 0.25, "μ⁺ μ⁻": 0.03, "not measured one by one (drawn as g g)": 11.88 },
  tau: { "ντ π⁻ π⁰": 25.49, "e⁻ ν̄e ντ": 17.85, "μ⁻ ν̄μ ντ": 17.37, "ντ π⁻": 10.82, "ντ π⁻ 2π⁰": 9.26, "ντ 2π⁻ π⁺": 9.02, "ντ 2π⁻ π⁺ π⁰": 4.49, "ντ π⁻ 3π⁰": 1.04, "other modes (drawn as π and π⁰)": 4.66 },
};

// Charge in thirds, and one unit of its own lepton number, of everything the page can name.
const CHARGE = new Map(Object.values(TILES).flatMap(([name, anti, charge]) => [[name, charge], [anti, 0 - charge]]));
for (const [name, charge] of [["π⁺", 3], ["π⁻", -3], ["π⁰", 0], ["K⁺", 3], ["K⁻", -3], ["K⁰", 0], ["K̄⁰", 0], ["W", 0], ["2γ", 0]]) CHARGE.set(name, charge);
const flavour = (name) => {
  const kind = "eμτ".split("").find((f) => name.includes(f) && !name.startsWith("π"));
  return kind ? [kind, name === `${kind}⁻` || name === `ν${kind}` ? 1 : -1] : null;
};
const COLOURS = { electron: "#0b6fb8", photon: "#a86a00", muon: "#1b7f3b", "charged hadron": "#c23c1c", "neutral hadron": "#7a3fc4", neutrino: "#6b7079" };
const colourOf = (name) => COLOURS[/^ν/.test(name) ? "neutrino" : /^e/.test(name) ? "electron" : /^μ/.test(name) ? "muon" : name === "γ" ? "photon" : CHARGE.get(name) ? "charged hadron" : "neutral hadron"];

const UNITS = { s: 1, ms: 1e-3, "μs": 1e-6, ns: 1e-9, ps: 1e-12, fs: 1e-15 };
const small = (power) => -[...power].reduce((n, c) => 10 * n + "⁰¹²³⁴⁵⁶⁷⁸⁹".indexOf(c), 0);
function seconds(text) {
  const [, digits, power, unit] = text.match(/^([\d.]+)(?: × 10⁻([⁰¹²³⁴⁵⁶⁷⁸⁹]+))? (\S+)/);
  return digits * 10 ** (power ? small(power) : 0) * UNITS[unit];
}

// Charge and the three lepton numbers are the same before and after every decay the page tells.
function conserved(step) {
  const [, from, into] = step.match(/^(\S+) → (.+)$/);
  if (/^quarks|invisible|drawn as/.test(into)) return;
  const sum = { charge: 0, e: 0, "μ": 0, "τ": 0 };
  const count = (name, sign) => {
    const [, times, one] = name.match(/^(\d?)(.+?)\*?$/);
    assert.ok(CHARGE.has(one), `an unknown particle ${one} in ${step}`);
    sum.charge += sign * (times || 1) * CHARGE.get(one);
    const f = flavour(one);
    if (f) sum[f[0]] += sign * (times || 1) * f[1];
  };
  count(from, 1);
  for (const name of into.replace(" → two jets", "").split(" ")) count(name, -1);
  assert.deepEqual(sum, { charge: 0, e: 0, "μ": 0, "τ": 0 }, step);
}

// Presses Drop again `times` times and brings back what the page said after each.
const again = (page, times) => page.evaluate((n) => Array.from({ length: n }, () => {
  document.querySelector("#again").click();
  return [document.querySelector("#outcome").textContent, document.querySelector("#missing").textContent];
}), times);

const tally = async (page) => ({
  drops: Number((await page.innerText("#tally h3")).match(/^Your drops: (\d+)$/)[1]),
  rows: await page.locator("#tally tr:has(td)").evaluateAll((list) => list.map((tr) => [...tr.children].map((td) => td.textContent).concat(tr.children[0].style.getPropertyValue("--mine"), tr.children[0].style.getPropertyValue("--theirs")))),
});

// What the detector shows: the names at the ends of the tracks, and each track with its colour and first points.
// Read inside the page, because a jet has tens of thousands of points.
async function tracks(page) {
  await page.waitForTimeout(80); // the next frame
  const seen = await page.evaluate((colours) => {
    const found = { labels: [], paths: [] };
    let path = null;
    for (const { what, at, fill, line } of document.querySelector("#detector").drawn) {
      if (what === "fillText") found.labels.push({ name: at[0], colour: fill });
      if (what === "beginPath") path = { steps: "", points: [] };
      else if (path && (what === "moveTo" || what === "lineTo")) {
        if (path.steps.length < 2) path.steps += what[0];
        if (path.points.length < 7) path.points.push(at);
      } else if (what === "stroke" && path?.steps === "ml" && colours.includes(line)) found.paths.push({ colour: line, points: path.points });
    }
    return found;
  }, Object.values(COLOURS));
  // The scale bar is a line of four points in the same grey as the neutrinos.
  return { names: seen.labels.filter((d) => CHARGE.has(d.name)), paths: seen.paths.filter((p) => p.points.length > 4) };
}

async function dropOne(page, title, anti) {
  const [plain, other, charge, spin, mass, life] = TILES[title];
  const name = anti ? other : plain;
  const real = anti && other !== plain;
  const tile = page.locator("#table button").filter({ has: page.locator("span", { hasText: new RegExp(`^${title}$`) }) });
  assert.equal(await tile.locator("b").innerText(), name);
  await tile.click();
  assert.equal(await tile.getAttribute("aria-pressed"), "true");
  assert.equal(await page.innerText("#facts h2"), `${name} ${real ? "anti-" : ""}${title}`);
  const facts = Object.fromEntries(await page.locator("#facts dt").evaluateAll((list) => list.map((dt) => [dt.textContent, dt.nextElementSibling.textContent])));
  // PDG 2026 gives 0.45 eV for the neutrino of the electron only; the page has to say why it stands on all three.
  assert.equal(/measured with electron antineutrinos.*holds for all three/.test(await page.innerText("#facts")), title.includes("neutrino"), `${title}: where the mass limit comes from`);
  const own = real ? 0 - charge : charge;
  const sign = own < 0 ? "−" : "+";
  assert.deepEqual([facts.Mass, facts.Charge, facts.Spin], [mass, own === 0 ? "0" : Math.abs(own) === 3 ? `${sign}1` : `${sign}${Math.abs(own)}/3`, spin], title);
  if (typeof life === "string") assert.equal(facts["Mean life"], life);
  else {
    close(seconds(facts["Mean life"]) / life, 1, 0.025, `mean life of ${name}`);
    assert.equal(facts["Mean life"].endsWith("(from its width)"), !["muon", "tau"].includes(title));
  }

  // Four drops with an eye on the picture. All tracks are named if there are nine at most.
  for (let i = 0; i < 4; i++) {
    if (i) await page.click("#again");
    const text = await page.innerText("#outcome");
    const { names, paths } = await tracks(page);
    const lost = names.filter((n) => n.name.startsWith("ν")).length;
    const told = text.match(/(\d+) particles reached the detector/);
    if (told) assert.equal(paths.length, Number(told[1]), "as many tracks as the text says");
    if (names.length) {
      assert.equal(paths.length, names.length, `${text}: a name for each track`);
      assert.equal(names.reduce((sum, n) => sum + CHARGE.get(n.name), 0), title === "top" || told ? 0 : own, `${text}: charge of ${names.map((n) => n.name)}`);
      for (const n of names) assert.equal(n.colour, colourOf(n.name), `colour of ${n.name}`);
      assert.deepEqual(paths.map((p) => p.colour).sort(), names.map((n) => colourOf(n.name)).sort(), "a track has the colour of its name");
      if (!lost) assert.equal(await page.innerText("#missing"), "", "nothing is missing without neutrinos");
    } else assert.ok(paths.length > 9, `${paths.length} tracks without names`);
    if (title === "electron" || title === "photon") {
      // The field points at the reader: a positive particle turns clockwise, a photon flies straight.
      const [a, b, c] = [0, 3, 6].map((k) => paths[0].points[k]);
      const bend = (b[0] - a[0]) * (a[1] - c[1]) - (a[1] - b[1]) * (c[0] - a[0]);
      if (own) assert.equal(Math.sign(bend), -Math.sign(own), `${name} bends the right way`);
      else close(bend, 0, 1e-6, "a photon flies straight");
    }
  }
  await checkText(page, title, name, life, real);
}

async function checkText(page, title, name, life, real) {
  const before = SHARES[title] ? (await tally(page)) : null;
  const times = !SHARES[title] ? 5 : ["top", "Higgs"].includes(title) ? 400 : 1200; // jets take the page longer
  const drops = await again(page, times);
  if (typeof life === "string") {
    const words = { photon: "Launched with 2 GeV. It does not decay; the detector stops it.", electron: "Launched with 2 GeV. It does not decay; the detector stops it." }[title]
      ?? (title.includes("neutrino") ? "Launched with 2 GeV. It crossed everything and left no trace." : title === "gluon" ? "Two gluons, 45 GeV each." : "Made as a pair with its antiparticle, 45 GeV each.");
    for (const [text, missing] of drops) {
      assert.ok(text.startsWith(words), text);
      if (title.includes("neutrino")) assert.equal(missing, "Missing momentum (the arrow): 2 GeV. The neutrinos took it.");
    }
    assert.equal(await page.isVisible("#hundred"), false, "nothing to count without decays");
    return;
  }
  const ways = new Map();
  let lived = 0;
  for (const [text, missing] of drops) {
    const [, partner, time, first, , rest] = text.match(/^(Made with its partner\. )?Lived (.+?) and decayed: (.+?)\.( Then (.+)\.)?$/);
    assert.equal(Boolean(partner), title === "top");
    lived += seconds(time);
    assert.ok(first.startsWith(`${name} → `), first);
    const steps = [first, ...(rest?.split("; ") ?? [])];
    steps.forEach(conserved);
    // Each unstable product that is named decays in its turn.
    if (!/^quarks|invisible|drawn as|jets/.test(first.split(" → ")[1])) for (const x of first.split(" → ")[1].split(" ")) if (/^[Wτ]/.test(x) && !x.startsWith("W*")) assert.ok(steps.slice(1).some((s) => s.startsWith(x[0])), `${x} is left without an end: ${text}`);
    if (first.endsWith(" W W*")) assert.deepEqual(steps.slice(1).filter((s) => s[0] === "W").map((s) => s.slice(0, 2)).sort(), ["W⁺", "W⁻"], "a Higgs leaves two opposite W");
    if (missing) assert.match(missing, /^Missing momentum \(the arrow\): [\d.e-]+ GeV\. The neutrinos took it\.$/);
    const way = first.slice(name.length + 3);
    ways.set(way, (ways.get(way) ?? 0) + 1);
  }
  close(lived / times / life, 1, 5.2 / Math.sqrt(times), `mean of ${times} lives of ${name}`); // five standard deviations and the rounding

  const now = await tally(page);
  assert.equal(now.drops, before.drops + times);
  const turned = (label) => (/drawn|jets|invisible/.test(label) && title !== "top" ? label : label.split(" ").map((x) => {
    const [, times, one] = x.match(/^(\d?)(.+)$/);
    const pair = Object.values(TILES).concat([["π⁻", "π⁺"]]).find((t) => t[0] === one || t[1] === one);
    return times + (pair ? (pair[0] === one ? pair[1] : pair[0]) : one);
  }).join(" "));
  const shares = Object.entries(SHARES[title]).map(([label, p]) => [real ? turned(label) : label, p]);
  assert.deepEqual(now.rows.map((r) => r[0]), shares.map(([label]) => label));
  for (const [i, [label, p]] of shares.entries()) {
    const [, , published] = now.rows[i];
    assert.equal(published.endsWith("left over"), label.includes("drawn as"));
    if (p === 100) assert.equal(published, "about 100%");
    else close(parseFloat(published), p, 0.06, `published share of ${label}`);
    const count = Math.round(now.rows[i][3] * now.drops) - Math.round(before.rows[i][3] * before.drops);
    assert.equal(count, ways.get(label) ?? 0, `${label} is counted when it happens`);
  }
  for (let i = 0; i < 20; i++) await page.locator("#hundred").evaluate((b) => b.click());
  const end = await tally(page);
  assert.equal(end.drops, now.drops + 2000);
  const sum = shares.reduce((s, [, p]) => s + p, 0);
  for (const [i, [label, p]] of shares.entries()) {
    const share = p / sum;
    const spread = Math.sqrt((share * (1 - share)) / end.drops);
    close(parseFloat(end.rows[i][1]) / 100, share, 5 * spread + 0.001, `share of ${label} in ${end.drops} drops`);
    close(Number(end.rows[i][3]), parseFloat(end.rows[i][1]) / 100, 0.001, "the bar is as long as the number says");
    close(Number(end.rows[i][4]), share, 0.001, "the mark stands at the published share");
  }
}

// The kind of picture and the numbers in its words, as the sources of the picture give them.
const PICTURES = {
  electron: ["Calculation", "proton sits in the centre"], muon: ["Calculation", "186 times smaller"], photon: ["Calculation", "25 μm wide and 100 μm apart"],
  charm: ["Calculation from a model", "its own antiquark"], bottom: ["Calculation from a model", "its own antiquark"], up: ["Calculation from a model", "HERA"], down: ["Calculation from a model", "HERA"],
  strange: ["Calculation from a model", "HERA"], gluon: ["Calculation from a model", "HERA"], top: ["Calculation", "3 × 10⁻²⁴ s"], tau: ["Calculation", "Below twice the tau mass it never happens"],
  "e neutrino": ["Calculation", "Made as an electron neutrino"], "μ neutrino": ["Calculation", "Made as a muon neutrino"], "τ neutrino": ["Calculation", "Made as a tau neutrino"],
  "W boson": ["Real data", "about 80 GeV"], "Z boson": ["Real data", "10,000 muon pairs recorded by CMS in 2011"], Higgs: ["Real data", "Near 91 GeV: the Z. The small group near 125 GeV"],
};
async function picture(page, title) {
  const [badge, words] = PICTURES[title];
  assert.equal(await page.innerText("#visual .badge b"), badge);
  await says(page, "#visual", words);
  assert.ok(await page.locator("#visual .sources a").count() && await page.locator("#facts .sources a").count(), `${title}: sources are named`);
  if (badge !== "Real data") return;
  await page.locator("#visual canvas").evaluate((el) => { el.id = "picture"; });
  await page.waitForFunction(() => document.querySelector("#picture").drawn?.filter((d) => d.what === "fillRect").length > 12);
  const { bars } = await chart(page, "picture");
  const between = (low, high) => bars.filter((b) => (b.from + b.to) / 2 > low && (b.from + b.to) / 2 < high).reduce((sum, b) => sum + b.n, 0);
  if (title === "Z boson") {
    // The mass of two light particles from their sideways momenta and angles.
    const masses = rows("cms-545/Zmumu.csv").map((r) => Math.sqrt(2 * r.pt1 * r.pt2 * (Math.cosh(r.eta1 - r.eta2) - Math.cos(r.phi1 - r.phi2))));
    close(between(60, 120), 10000, 5, "all muon pairs of the file are in the picture");
    for (const { from, to, n } of bars) close(n, masses.filter((m) => m >= Math.round(from) && m < Math.round(to)).length, 6, `pairs from ${Math.round(from)} GeV`); // a few lie on an edge
    const top = bars.reduce((a, b) => (b.n > a.n ? b : a));
    close((top.from + top.to) / 2, 91.19, 1, "the peak stands at the mass of the Z");
  } else if (title === "Higgs") {
    const masses = ["2e2mu", "4e", "4mu"].flatMap((kind) => [2011, 2012].flatMap((year) => rows(`cms-5200/${kind}_${year}.csv`).map((r) => r.M)));
    close(between(70, 190), masses.filter((m) => m >= 70 && m < 190).length, 0.1, "all events of the files are in the picture");
  } else assert.ok(between(70, 80) > 3 * between(90, 100), "the counts drop near the mass of the W");
}

async function matter(page) {
  for (const title of Object.keys(TILES)) {
    await dropOne(page, title, false);
    await picture(page, title);
  }
  // Without the neutrinos a muon leaves an electron and an arrow; the text still says what is missing.
  await page.getByLabel("Show neutrinos").uncheck();
  await page.locator("#table button", { hasText: "muon" }).click();
  assert.deepEqual((await tracks(page)).names.map((n) => n.name), ["e⁻"]);
  assert.ok(numbersIn(await page.innerText("#missing"))[0] < 0.053, "the neutrinos cannot take more than half the mass of the muon");
  // By hand: a particle carried to the detector is dropped, one let go beside it is not.
  const tile = await page.locator("#table button", { hasText: "photon" }).boundingBox();
  const stage = await page.locator("#detector").boundingBox();
  for (const [y, name] of [[tile.y + tile.height / 2 + 30, "μ⁻"], [stage.y + stage.height / 2, "γ"]]) {
    await page.mouse.move(tile.x + tile.width / 2, tile.y + tile.height / 2);
    await page.mouse.down();
    await page.mouse.move(tile.x + tile.width / 2 - 20, y, { steps: 4 });
    await page.mouse.up();
    assert.ok((await page.innerText("#facts h2")).startsWith(name), `${name} after the drag`);
  }
}

async function antimatter(page) {
  await page.getByLabel("Antiparticles").check();
  for (const title of Object.keys(TILES)) await dropOne(page, title, true);
}

export const DROP_PLAYS = [
  { name: "Drop a particle: names, numbers, decays, counts, tracks and pictures are right", page: "index.html", play: matter },
  { name: "Drop an antiparticle: every charge and name turns over, nothing else does", page: "index.html", play: antimatter },
];
