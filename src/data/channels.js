// Which way each particle can decay. Probabilities are looked up in the PDG table by their id.
// products are for the particle itself; for the antiparticle every product is turned into its antiparticle.
// label is only given where the product names would not say enough.
// jets: the products are quarks or gluons and become hadrons.
import { PDG } from "./pdg.js";
import { anti, species } from "./species.js";

const br = (id) => PDG.branchings[id];
const channel = (id, label, products, extra = {}) => ({ id, label, products, p: br(id).value, plus: br(id).plus, minus: br(id).minus, ...extra });
const PI0 = 111, PIP = 211, PIM = -211;

const tau = [
  channel("S035.16", null, [16, PIM, PI0]),
  channel("S035.2", null, [11, -12, 16], { weak: true }),
  channel("S035.1", null, [13, -14, 16], { weak: true }),
  channel("S035.12", null, [16, PIM]),
  channel("S035.201", null, [16, PIM, PI0, PI0]),
  channel("S035.258", null, [16, PIM, PIP, PIM]),
  channel("S035.262", null, [16, PIM, PIP, PIM, PI0]),
  channel("S035.203", null, [16, PIM, PI0, PI0, PI0]),
];

const up = br("S044.21").value * 2 - br("S044.17").value;
const downStrange = (br("S044.22").value * 3 - br("S044.6").value) / 2;

export const CHANNELS = {
  13: [channel("S004.1", null, [11, -12, 14], { weak: true, about: true })],
  15: tau,
  24: [
    channel("S043.8", "quarks → two jets", null, { jets: true, choose: [[[2, -1], 1], [[4, -3], 1]] }),
    channel("S043.5", null, [-15, 16]),
    channel("S043.1", null, [-11, 12]),
    channel("S043.2", null, [-13, 14]),
  ],
  23: [
    channel("S044.7", "quarks → two jets", null, { jets: true, choose: [[[2, -2], up], [[4, -4], br("S044.17").value], [[1, -1], downStrange], [[3, -3], downStrange], [[5, -5], br("S044.6").value]] }),
    channel("S044.9", "neutrinos: invisible", null, { choose: [[[12, -12], 1], [[14, -14], 1], [[16, -16], 1]] }),
    channel("S044.8", null, [-15, 15]),
    channel("S044.2", null, [-13, 13]),
    channel("S044.1", null, [-11, 11]),
  ],
  25: [
    channel("S126.4", "b b̄ → two jets", [5, -5], { jets: true }),
    channel("S126.1", "W W*", [24, -24], { virtual: true }),
    channel("S126.5", null, [-15, 15]),
    channel("S126.2", "Z Z*", [23, 23], { virtual: true }),
    channel("S126.6", null, [23, 22]),
    channel("S126.3", null, [22, 22]),
    channel("S126.8", null, [-13, 13]),
  ],
  6: [{ id: "Q007.1", products: [24, 5], p: 1, about: true }],
  111: [{ products: [22, 22], p: 1 }],
  221: [{ products: [22, 22], p: 1 }],
};

// What the listed channels leave out. It is drawn as the nearest thing we have, and the label says so.
const REST = {
  15: { label: "other modes (drawn as π and π⁰)", products: [16, PIM, PI0] },
  25: { label: "not measured one by one (drawn as g g)", products: [21, 21], jets: true },
};
for (const [id, extra] of Object.entries(REST)) {
  const list = CHANNELS[id];
  list.push({ ...extra, id: "rest", rest: true, p: 1 - list.reduce((s, c) => s + c.p, 0) });
}

export function channelLabel(id, channel) {
  if (channel.label) return channel.label;
  const names = channel.products.map((x) => species(id < 0 ? anti(x) : x).name);
  return [...new Set(names)].map((n) => (names.filter((x) => x === n).length > 1 ? `${names.filter((x) => x === n).length}${n}` : n)).join(" ");
}
