// The fixed text of the two study tasks with real events. Every number in it stands here once more with the place it comes
// from: typed from the source, or worked out in this file. A new number on a page has to be added here.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { FOUR_LEPTON_FILES } from "../src/data/four-leptons.js";
import { FIELD } from "../src/physics/higgs.js";
import { NEEDED, WIDTHS, anywhere, tryWindow } from "../src/physics/hunt.js";
import { fourLeptonMasses } from "../src/physics/peak.js";
import { STEP } from "../src/physics/record.js";

const file = (name) => readFileSync(new URL(`../${name}`, import.meta.url), "utf8");
const main = (name) => file(name).match(/<main[\s\S]*<\/main>/)[0];
const plain = (html) => html.replace(/<h3[^>]*>\d\. /g, "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ");
const words = (n) => n.toLocaleString("en-US");
const field = `${FIELD[0]} to ${FIELD[1]} GeV`;

// The chance to be at least s standard deviations above the mean, summed up here and not taken from the lab.
function tail(s) {
  let sum = 0;
  for (let x = s + 0.0005; x < s + 12; x += 0.001) sum += Math.exp((-x * x) / 2) * 0.001;
  return sum / Math.sqrt(2 * Math.PI);
}

const PAIRS = file("data/cms-545/Zmumu.csv").trim().split("\n").length - 1;

const Z = [
  `You get ${words(PAIRS)} real pairs of each kind from CMS, 2011.`, // the files of record 545
  "Bachelor, year 1 to 2.", "About 45 minutes: our guess, not yet tried with a class.", // ours
  "With 10,000 events instead of 1,000, the counting error will…",
  "CMS measured the momentum scale of its muons to 0.2%, with the help of Z decays.", // arXiv:1206.4071
  "For a mean of N values the variance falls as 1/N.", // PDG statistics, eq. 40.6
  "A proposal for marking, 2 points each. Not the distance to the published value, that earns nothing:",
  "events derived from the 2011 lepton data, CMS, CERN Open Data, CC0, unchanged. CMS chose them for teaching, with pair masses from 60 to 120 GeV.",
  `The page then moves the window by ${STEP} GeV to each side and gives the larger change; the ${STEP} GeV is our choice.`,
];
const HIGGS = [
  "CMS recorded such events in 2011 and 2012.", "Higgs candidate events from 2011 and 2012, CMS, CERN Open Data, CC0, unchanged.", // record 5200
  "Bachelor, year 2 to 3.", "About 45 minutes: our guess, not yet tried with a class.", // ours
  `1 sigma is about 1 in ${Math.round(1 / tail(1))}, 2 sigma 1 in ${Math.round(1 / tail(2))}, 3 sigma 1 in ${Math.round(1 / tail(3) / 100) * 100}, 5 sigma 1 in ${(1 / tail(5) / 1e6).toFixed(1)} million.`,
  "ATLAS, the other large experiment, saw its new particle at 126.0 ± 0.4 ± 0.4 GeV, in collisions of its own.", // arXiv:1207.7214
  "CMS blurs the mass of four leptons by 1 to 2 GeV, so leave some room on each side.", // arXiv:1207.7235
  `have a bump as good as this somewhere from ${field}, for a window of this width.`,
  `“2.7 sigma means the Higgs is there with a probability of ${(100 * (1 - 0.0039)).toFixed(1)}%.” What is wrong with that?`, // 0.39%: 12 of 18 events, by the binomial formula
  `We let a program hunt in 1,500 such sets, with every window from ${WIDTHS.join(" to ")} GeV wide: half of the best bumps had more than 2.2 sigma, and about one in four was better than the real one in the CMS window (2.7 sigma).`, // repeated in hunt.test.js
  "A proposal for marking, 2 points each. Not the sigma, that earns nothing:",
  `Only the events from ${field} are used: below is the tail of the Z, above begin pairs of Z.`,
  "The chance anywhere is played 1,000 times with one width of the window.",
  "its analyses of 2012 were done in a “blind” way.", "Roodman 2003",
];

for (const [name, list] of [["task-z.html", Z], ["task-higgs.html", HIGGS]]) {
  test(`${name}: every number in the text is that of its source`, () => {
    let text = plain(main(name));
    for (const phrase of list) {
      assert.ok(text.includes(phrase), `${name} should say "${phrase}"`);
      text = text.replace(phrase, "");
    }
    assert.equal(text.match(/.{0,40}\d.{0,20}/)?.[0], undefined, "a number that is not listed here");
  });
}

// Sentences without a number that would teach the wrong thing if one word turned.
test("the study tasks explain the events, the errors and the chances the right way round", () => {
  for (const [name, phrases] of [
    ["task-z.html", [
      "Will this change shrink with more events too?", "which part of it would not shrink with ten times more events?",
      "A muon or an electron can radiate a photon on its way. The pair then lacks that energy; CMS adds such photons back in its Higgs measurement, this page does not.", // arXiv:2409.13663
      "a student can tell an error that shrinks with more data from one that does not, and does not mistake a small counting error for a good measurement",
      "The uncertainty is larger than the counting error, and its parts are named.",
      "Only pairs with opposite charges that fly alone are kept, as in Find the peak. A larger number of events contains the smaller one, so two such rows are not independent.",
      "The background under the peak is read from two strips beside the window, each as wide as the window itself. The mass is the mean of what is left.",
      "Leave the Z there for later: that page tells its mass.", "Rows with a star were written after the published value was shown.", "* written after the published value was shown.",
    ]],
    ["task-higgs.html", [
      "The page counts the events inside and in two strips beside it, and tells how often chance alone would fill the window that well.",
      "You will also get events with no particle in them at all, spread by chance.", `find the best bump in at least ${["zero", "one", "two", "three"][NEEDED.sets]} sets`,
      "Chance here: how often chance alone fills this window that well. Chance anywhere: how often events spread by chance have a bump as good",
      "The page starts from “there is only chance” and tells how often you would then see this. It does not tell how probable “only chance” is.",
      "the p-value is not the probability of the hypothesis", "The PDG calls it the look-elsewhere effect.", // PDG statistics, 40.3.2
      "a chance counted in a place fixed before from a chance counted where the bump looked best, and does not call a hint a discovery",
      "The first window has a reason that does not come from these events.", "A small chance of luck is not turned into a probability of the Higgs",
      "its first window reads “seen before”", "The background is taken as even over the window and its two strips; CMS computed it from theory and other data.",
      "Whoever also tries many widths, as you did, is fooled a little more often than this column says.", "* written after the published result was shown.",
      "CMS made them for teaching and says they do not suit a full analysis.", // record 5200
    ]],
  ]) for (const phrase of phrases) assert.ok(plain(main(name)).includes(phrase), `${name} should say "${phrase}"`);
});

test("the links in the study tasks lead to the paper that says it", () => {
  const PDG = "https://pdg.lbl.gov/2026/reviews/rpp2026-rev-statistics.pdf";
  const links = (name) => [...main(name).matchAll(/<a href="([^"]+)">([\s\S]*?)<\/a>/g)].map(([, to, text]) => [plain(text), to]);
  assert.deepEqual(links("task-z.html"), [
    ["Find the peak", "peak.html"], ["adds such photons back", "https://arxiv.org/abs/2409.13663"], ["to 0.2%, with the help of Z decays", "https://arxiv.org/abs/1206.4071"], ["falls as 1/N", PDG],
    ["events derived from the 2011 lepton data", "https://opendata.cern.ch/record/545"], ["the LEP collider", "https://arxiv.org/abs/hep-ex/0509008"], ["All references", "REFERENCES.csv"],
  ]);
  assert.deepEqual(links("task-higgs.html"), [
    ["Find the Higgs", "higgs.html"], ["126.0 ± 0.4 ± 0.4 GeV", "https://arxiv.org/abs/1207.7214"], ["by 1 to 2 GeV", "https://arxiv.org/abs/1207.7235"], ["the p-value is not the probability of the hypothesis", PDG], ["the look-elsewhere effect", PDG],
    ["Higgs candidate events from 2011 and 2012", "https://opendata.cern.ch/record/5200"], ["in a “blind” way", "https://arxiv.org/abs/1207.7235"], ["Roodman 2003", "https://arxiv.org/abs/physics/0312102"], ["All references", "REFERENCES.csv"],
  ]);
});

test("the chance anywhere is played as often as the page says", () => {
  const real = FOUR_LEPTON_FILES.flatMap((name) => fourLeptonMasses(file(name))).filter((m) => m >= FIELD[0] && m < FIELD[1]);
  const window = [121.5, 130.5];
  const hits = anywhere(real, window, tryWindow(real, window).luck) * 1000;
  assert.ok(Math.abs(hits - Math.round(hits)) < 1e-9 && Math.round(hits) % 2, `${hits} of 1,000`); // an odd count, so it cannot come from 500 plays
});
