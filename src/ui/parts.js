// Small parts that several pages use: rows of buttons and lists of numbers.

// A row of buttons, one for each [name, value].
export function buttons(box, choices, onClick) {
  box.replaceChildren(...choices.map(([name, value]) => {
    const b = Object.assign(document.createElement("button"), { type: "button", textContent: name });
    b.choice = value;
    b.addEventListener("click", () => onClick(value));
    return b;
  }));
}

// Marks the buttons whose value fits.
export const press = (box, fits) => {
  for (const b of box.children) b.setAttribute("aria-pressed", String(fits(b.choice)));
};

// Fills a list with [name, value] rows.
export const list = (box, rows) => box.replaceChildren(...rows.flatMap((row) => row.map((text, i) => Object.assign(document.createElement(i ? "dd" : "dt"), { textContent: text }))));
