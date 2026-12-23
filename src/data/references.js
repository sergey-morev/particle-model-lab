// REFERENCES.csv is the one list of sources. The page looks links up in it by id.
export function parseReferences(text) {
  const rows = text.trim().split(/\r?\n/).map((line) => [...line.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)].map((m) => m[1].replace(/^"|"$/g, "").replaceAll('""', '"')));
  const [head, ...rest] = rows.map((row) => row.slice(0, 8));
  return new Map(rest.map((row) => [row[0], Object.fromEntries(head.map((name, i) => [name, row[i]]))]));
}
