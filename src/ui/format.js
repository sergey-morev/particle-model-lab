const SUP = { "-": "⁻", 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" };
export const power = (n) => `10${[...String(n)].map((c) => SUP[c]).join("")}`;

const TIMES = [[1, "s"], [1e-3, "ms"], [1e-6, "μs"], [1e-9, "ns"], [1e-12, "ps"], [1e-15, "fs"]];

export function time(seconds) {
  if (seconds < 1e-15) {
    let n = Math.floor(Math.log10(seconds));
    let digits = (seconds / 10 ** n).toPrecision(2);
    if (digits === "10") [digits, n] = ["1.0", n + 1];
    return `${digits} × ${power(n)} s`;
  }
  const [size, unit] = TIMES.find(([size]) => seconds >= size);
  return `${Number((seconds / size).toPrecision(3))} ${unit}`;
}

// Masses are shown with the rounding PDG itself prints, such as "1776.93+-0.09 MeV".
export function mass(entry) {
  if (!entry) return "0 (in theory)";
  if (entry.limit) return entry.value < 1e-12 ? `0; measured below ${power(Math.round(Math.log10(entry.value * 1e9)))} eV` : `below ${Number((entry.value * 1e9).toPrecision(2))} eV`;
  return entry.text.replace(/\s*\+-\s*/, " ± ").replace(/\+(\d\S*?)-(\d)/, " +$1 −$2");
}

export const charge = (thirds) => {
  if (!thirds) return "0";
  const sign = thirds > 0 ? "+" : "−";
  const n = Math.abs(thirds);
  return sign + (n % 3 ? `${n}/3` : n / 3);
};

export const percent = (p) => p > 0 && p < 1e-8 ? `${scientific(100 * p, "").trim()}%` : `${Number((100 * p).toPrecision(p < 0.01 ? 2 : 3))}%`;

const plain = (x) => (x >= 1000 ? Math.round(Number(x.toPrecision(4))).toLocaleString("en-US") : String(Number(x.toPrecision(3))));
function scientific(x, unit) {
  let n = Math.floor(Math.log10(x));
  let digits = (x / 10 ** n).toPrecision(2);
  if (digits === "10") [digits, n] = ["1.0", n + 1];
  return `${digits} × ${power(n)} ${unit}`;
}
const inUnits = (units) => (x) => {
  if (x === 0) return `0 ${units.name}`;
  const found = units.find(([size]) => x >= size * 0.9995);
  const [size, unit, most = Infinity] = found ?? units.at(-1);
  return !found || x / size >= most ? scientific(x / (found ? size : units.base), found ? unit : units.name) : `${plain(x / size)} ${unit}`;
};
const list = (units, name) => Object.assign(units, { base: 1, name });

// Metres, seconds, GeV and m/s, each in the unit people would use.
export const length = inUnits(list([[9.4607304725808e15, "light-years"], [1.495978707e11, "au"], [1e3, "km"], [1, "m"], [1e-3, "mm"], [1e-6, "μm"], [1e-9, "nm"], [1e-12, "pm"], [1e-15, "fm"]], "m"));
export const duration = inUnits(list([[31557600, "years"], [86400, "days"], [3600, "hours"], [60, "minutes"], [1, "s"], [1e-3, "ms"], [1e-6, "μs"], [1e-9, "ns"], [1e-12, "ps"], [1e-15, "fs"]], "s"));
export const energy = inUnits(list([[1e9, "EeV", 1e4], [1e6, "PeV"], [1e3, "TeV"], [1, "GeV"], [1e-3, "MeV"], [1e-6, "keV"]], "GeV"));
export const slow = inUnits(list([[1e3, "km/s"], [1, "m/s"], [1e-3, "mm/s"]], "m/s"));
export const number = (x) => (x >= 1e7 ? scientific(x, "").trim() : plain(x));

// Percent of the speed of light, with as many nines as it takes. `gap` is 1 - v/c.
export function ofLight(gap) {
  if (gap < 1e-13) return `99.${"9".repeat(11)}…%`;
  return `${(100 - 100 * gap).toFixed(gap > 0.01 ? 1 : Math.ceil(-Math.log10(100 * gap)) + 1)}%`;
}
