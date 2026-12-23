// The picture of the particle the student tapped, with its label and its sources.
import { VISUALS } from "../data/visuals.js";
import { createCloud } from "./cloud.js";
import { createCurves } from "./curves.js";
import { createMixture } from "./mixture.js";
import { buttons, press } from "./parts.js";
import { createPeak } from "./peak.js";

const make = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};

// Every other kind is a cloud of dots.
const DRAW = {
  peak: (canvas, visual, anti, note) => {
    const tip = make("span", { className: "tip", hidden: true });
    canvas.after(tip);
    return createPeak(canvas, tip, note, visual);
  },
  curve: (canvas, visual, anti) => createCurves(canvas, visual.plot, anti),
  flavours: (canvas, visual, anti, note) => createMixture(canvas, note, visual, anti),
};

export function createVisual(root, sources) {
  let current = null; // the drawing on the page: { redraw, stop }

  function show(id, name) {
    const visual = VISUALS[Math.abs(id)];
    current?.stop?.();
    const stage = make("div", { className: `picture shows-${visual.kind}` });
    const note = make("p", { className: "note" });
    const own = id < 0 && ["atom", "pair"].includes(visual.kind);
    const refs = own ? [...visual.refs, "pdg-conservation"] : visual.refs;
    // The label and the sources sit on the picture itself.
    const box = make("div", { className: "visual" }, make("div", { className: "badge" }, make("b", { textContent: visual.badge }), sources(refs)), stage, note);
    const canvas = make("canvas");
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", `${name}: ${visual.text}`);
    stage.append(canvas);
    root.replaceChildren(box);
    const draw = (state) => {
      current?.stop?.();
      current = DRAW[visual.kind]?.(canvas, visual, id < 0, note) ?? createCloud(canvas, visual, state);
      current.redraw();
    };
    if (visual.states) {
      const states = make("div", { className: "states" });
      const choose = (state) => { draw(state); press(states, (i) => i === state); };
      buttons(states, visual.states.map((label, i) => [label, i]), choose);
      stage.after(states);
      choose(0);
    } else draw(0);
    box.append(make("p", { textContent: id < 0 && visual.kind === "flavours" ? visual.text.replace(" neutrino", " antineutrino") : id < 0 && visual.plot?.proton ? visual.text.replace("a lone ", "a lone anti-") : visual.text }));
    if (own) box.append(make("p", { textContent: "For the antiparticle the picture is the same, with matter and antimatter swapped everywhere." }));
    if (visual.link) box.append(make("p", {}, make("a", { href: visual.link[0], textContent: visual.link[1] })));
  }

  return { show, redraw: () => current?.redraw() };
}
