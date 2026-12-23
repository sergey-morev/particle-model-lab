// A peak in real events, which come from files.
import { FOUR_LEPTON_FILES } from "../data/four-leptons.js";
import { PDG } from "../data/pdg.js";
import { W_EVENTS } from "../data/w.js";
import { fourLeptonMasses, histogram, parseEvents } from "../physics/peak.js";
import { createHistogram } from "./histogram.js";

async function load(file) {
  const response = await fetch(file);
  if (!response.ok) throw new Error(String(response.status));
  return response.text();
}
const SETS = {
  w: async () => W_EVENTS,
  z: async () => {
    const masses = parseEvents(await load("data/cms-545/Zmumu.csv"), PDG.particles.mu.mass.value).map((e) => e.mass);
    return { range: [60, 120], width: 1, bins: histogram(masses, [60, 120], 1) };
  },
  higgs: async () => {
    const masses = (await Promise.all(FOUR_LEPTON_FILES.map(load))).flatMap(fourLeptonMasses);
    return { range: [70, 190], width: 3, bins: histogram(masses, [70, 190], 3) };
  },
};

export function createPeak(canvas, tip, note, visual) {
  const chart = createHistogram(canvas, tip, () => {});
  SETS[visual.source]()
    .then(({ range, width, bins }) => chart.show({ bins, range, width, window: null, snap: 0.1, ticks: 20, label: visual.label, curve: null }))
    .catch(() => { note.textContent = "The event file did not load. Check the connection and tap again."; });
  return { redraw: chart.redraw };
}
