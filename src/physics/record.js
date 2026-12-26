// The rows of a lab sheet: one measurement of a wide peak each, with its two uncertainties kept apart.
import { measure } from "./peak.js";

export const STEP = 1; // GeV; how far the window is moved to each side

// The mass in the window, its counting error, and the largest change when the window moves by one step.
export function weigh(masses, [a, b], range) {
  const found = measure(masses, [a, b], range);
  if (found.problem) return found;
  if (!found.clear) return { problem: "No clear peak in this window. Mark one around the peak." };
  const moved = [-STEP, STEP].map((d) => measure(masses, [a + d, b + d], range));
  if (moved.some((m) => !m.clear)) return { problem: `Too close to the edge: the window needs ${STEP} GeV of room to move.` };
  return { mass: found.mass, counting: found.massError, shift: Math.max(...moved.map((m) => Math.abs(m.mass - found.mass))) };
}

// What is different from the row before.
export function changed(row, before) {
  if (!before) return ["first row"];
  const list = [];
  if (row.lepton !== before.lepton) list.push("particles");
  if (row.events !== before.events) list.push("events");
  if (row.from !== before.from || row.to !== before.to) list.push("window");
  return list.length ? list : ["nothing"];
}

// The distance to a published value: in GeV, and in units of an uncertainty.
export function distance(mass, uncertainty, known) {
  const off = mass - known;
  return { off, times: Math.abs(off) / uncertainty };
}

export function toCsv(rows) {
  const head = "row,particles,events,window_from_GeV,window_to_GeV,mass_GeV,counting_error_GeV,change_with_window_GeV,changed,after_published_value";
  return [head, ...rows.map((r, i) => [i + 1, r.lepton, r.events, r.from, r.to, r.mass.toFixed(3), r.counting.toFixed(3), r.shift.toFixed(3), changed(r, rows[i - 1]).join(" + "), r.late ? "yes" : "no"].join(","))].join("\n") + "\n";
}
