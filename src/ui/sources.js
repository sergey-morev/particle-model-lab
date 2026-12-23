// Lines such as "Sources: PDG 2026, muon · CMS 2017", with links taken from REFERENCES.csv.
import { parseReferences } from "../data/references.js";

const list = fetch("REFERENCES.csv").then((response) => {
  if (!response.ok) throw new Error(String(response.status));
  return response.text();
}).then(parseReferences);
list.catch(() => {}); // reported where it is used

export function sources(ids) {
  const line = document.createElement("p");
  line.className = "sources";
  line.textContent = "Sources: ";
  list.then((known) => {
    ids.forEach((id, i) => {
      const { link, short, reference } = known.get(id);
      const a = Object.assign(document.createElement("a"), { href: link, textContent: short, title: reference });
      line.append(i ? " · " : "", a);
    });
  }).catch(() => line.append("the list did not load; see REFERENCES.csv in the repository."));
  return line;
}
