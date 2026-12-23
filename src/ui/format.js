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
  return sign + (n === 3 ? "1" : `${n}/3`);
};

export const percent = (p) => `${Number((100 * p).toPrecision(p < 0.01 ? 2 : 3))}%`;
