// The sheet of a study task: kept in this browser, with written answers, a print, a CSV file and a fresh start.
// The page needs #kept, #print, #save, #again and a text field for each note, followed by its copy for the print.
const $ = (id) => document.getElementById(id);

// fresh() is an empty sheet; whole(kept) says whether a kept one can be used; draw() shows everything else on the page.
export function createSheet({ key, fresh, whole, notes, draw, toCsv, file }) {
  const now = fresh();
  try {
    const kept = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(kept?.rows) && whole(kept)) Object.assign(now, kept);
  } catch { /* storage closed or damaged: start with an empty sheet */ }

  function keep() {
    try {
      localStorage.setItem(key, JSON.stringify(now));
      $("kept").textContent = "Kept in this browser only. Nothing is sent anywhere.";
    } catch {
      $("kept").textContent = "This browser keeps nothing: print the sheet before you close the page.";
    }
  }
  const copy = (id) => { $(id).nextElementSibling.textContent = $(id).value || "(empty)"; };

  function show() {
    for (const id of notes) {
      if ($(id).value !== (now.notes[id] ?? "")) $(id).value = now.notes[id] ?? "";
      copy(id);
    }
    $("save").disabled = !now.rows.length;
    $("again").textContent = "Start again";
    draw();
    keep();
  }

  for (const id of notes) $(id).addEventListener("input", () => { now.notes[id] = $(id).value; copy(id); keep(); });
  $("print").addEventListener("click", () => print());
  $("save").addEventListener("click", () => {
    const url = URL.createObjectURL(new Blob([toCsv(now.rows)], { type: "text/csv" }));
    Object.assign(document.createElement("a"), { href: url, download: file }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  $("again").addEventListener("click", () => {
    if ($("again").textContent === "Start again") $("again").textContent = "Empty the whole sheet?";
    else {
      Object.assign(now, fresh());
      show();
    }
  });
  return { now, show, keep };
}

// A small button in a table, with a longer name for screen readers.
export function rowButton(text, label, onClick) {
  const b = Object.assign(document.createElement("button"), { type: "button", textContent: text });
  b.setAttribute("aria-label", label);
  b.addEventListener("click", onClick);
  return b;
}
export function tableRow(cells) {
  const line = document.createElement("tr");
  line.append(...cells.map((text) => Object.assign(document.createElement("td"), { textContent: text })));
  return line;
}
