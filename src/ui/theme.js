// The Dark switch in the header, shared by all pages. The first paint is handled by a line in each page's head.
export function themeSwitch(onChange) {
  const root = document.documentElement;
  const box = document.getElementById("dark");
  box.checked = root.dataset.theme === "dark";
  box.addEventListener("change", () => {
    root.dataset.theme = box.checked ? "dark" : "light";
    try { localStorage.setItem("pml-theme", root.dataset.theme); } catch { /* private mode: the choice lasts until reload */ }
    onChange();
  });
}
