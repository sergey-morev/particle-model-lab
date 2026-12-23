import { species } from "../data/species.js";
import { LAYERS, stopFor, trace } from "../physics/tracks.js";

const NAMES = ["bg", "text", "muted", "accent", "electron", "photon", "muon", "charged-hadron", "neutral-hadron", "neutrino"];
const RINGS = ["accent", "electron", "charged-hadron", "muon"];
const FLIGHT = 1300; // ms for the products to cross the picture

// The colours of the current theme, from styles.css.
function readColours() {
  const style = getComputedStyle(document.documentElement);
  return Object.fromEntries(NAMES.map((name) => [name.replace("-", " "), style.getPropertyValue(`--${name}`).trim()]));
}

// Half of the picture, in metres. Slow products curl up near the centre, so the muon needs a close look.
const reachOf = (id) => ({ 13: 0.12, 15: 2.1, 11: 2.1, 22: 2.1 })[Math.abs(id)] ?? 7.8;

// Moves a label up or down until it covers no other. The way is chosen once: a label that turned back at the middle would never stop.
export function freeHeight(taken, x, y, middle) {
  const step = y > middle ? -14 : 14;
  while (taken.some(([a, b]) => Math.abs(a - x) < 24 && Math.abs(b - y) < 14)) y += step;
  return y;
}

export function createView(canvas) {
  const ctx = canvas.getContext("2d");
  let colours = readColours();
  let scene = null;
  let showInvisible = true;
  let frame = 0;
  const still = matchMedia("(prefers-reduced-motion: reduce)");

  function size() {
    const box = canvas.getBoundingClientRect();
    const ratio = Math.min(devicePixelRatio || 1, 3);
    canvas.width = Math.round(box.width * ratio);
    canvas.height = Math.round(box.height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    return { w: box.width, h: box.height };
  }

  function draw(now) {
    const { w, h } = size();
    const reach = scene?.reach ?? 7.8;
    const k = Math.min(w, h) / 2 / reach;
    const X = (x) => w / 2 + x * k;
    const Y = (y) => h / 2 - y * k;
    ctx.clearRect(0, 0, w, h);

    LAYERS.forEach((layer, i) => {
      const ring = colours[RINGS[i].replace("-", " ")];
      ctx.beginPath();
      ctx.arc(X(0), Y(0), layer.to * k, 0, 2 * Math.PI);
      if (layer.from) {
        ctx.moveTo(X(layer.from), Y(0));
        ctx.arc(X(0), Y(0), layer.from * k, 0, 2 * Math.PI, true);
      }
      ctx.fillStyle = `${ring}14`;
      ctx.fill();
      ctx.strokeStyle = `${ring}40`;
      ctx.lineWidth = 1;
      ctx.stroke();
      const top = (layer.from + layer.to) / 2;
      if (i && top < reach * 1.02 && (layer.to - layer.from) * k > 14) {
        ctx.fillStyle = `${ring}`;
        ctx.font = "10px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(layer.name, X(0), Y(top) + 3);
      }
    });
    scaleBar(h, k, reach);
    if (!scene) return;

    const age = still.matches ? Infinity : now - scene.born;
    const flying = age - scene.wait;
    if (flying < 0 && scene.wait > 0) {
      const pulse = 7 + 2 * Math.sin(now / 90);
      ctx.beginPath();
      ctx.arc(X(0), Y(0), pulse, 0, 7);
      ctx.fillStyle = colours.text;
      ctx.fill();
      ctx.font = "600 15px system-ui, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(species(scene.id).name, X(0) + 15, Y(0) - 8);
      frame = requestAnimationFrame(draw);
      return;
    }
    const front = (Math.max(0, flying) / FLIGHT) * scene.longest;
    const labels = [];
    for (const t of scene.tracks) {
      if (t.kind === "neutrino" && !showInvisible) continue;
      const upTo = Math.min(t.points.length, Math.max(2, Math.ceil((front / t.length) * t.points.length)));
      ctx.beginPath();
      for (let i = 0; i < upTo; i++) ctx[i ? "lineTo" : "moveTo"](X(t.points[i][0]), Y(t.points[i][1]));
      ctx.strokeStyle = colours[t.kind];
      ctx.lineWidth = t.kind === "neutrino" ? 1.2 : 1.8;
      ctx.setLineDash({ neutrino: [2, 5], photon: [6, 4], "neutral hadron": [6, 4] }[t.kind] ?? []);
      ctx.stroke();
      ctx.setLineDash([]);
      if (upTo < t.points.length) continue;
      const [x, y] = t.points.at(-1);
      if (t.hit) {
        ctx.beginPath();
        ctx.arc(X(x), Y(y), 2.5 + 2 * Math.log10(1 + t.energy * 4), 0, 7);
        ctx.fillStyle = `${colours[t.kind]}90`;
        ctx.fill();
      }
      labels.push(t);
    }
    if (scene.tracks.length <= 9) nameTracks(labels, X, Y, w, h);
    if (scene.missing > 1e-3 && front >= scene.longest) missing(X, Y, k, reach);
    if (front < scene.longest) frame = requestAnimationFrame(draw);
  }

  function nameTracks(list, X, Y, w, h) {
    ctx.font = "600 13px system-ui, sans-serif";
    ctx.textAlign = "center";
    const taken = [];
    for (const t of list) {
      const [x, y] = t.curled ? t.far : t.points.at(-1);
      const r = Math.hypot(x, y) || 1;
      const px = Math.min(w - 14, Math.max(14, X(x) + (15 * x) / r));
      const py = freeHeight(taken, px, Math.min(h - 8, Math.max(14, Y(y) - (15 * y) / r + 4)), h / 2);
      taken.push([px, py]);
      ctx.lineWidth = 3;
      ctx.strokeStyle = colours.bg;
      ctx.strokeText(t.name, px, py);
      ctx.fillStyle = colours[t.kind];
      ctx.fillText(t.name, px, py);
    }
  }

  function missing(X, Y, k, reach) {
    const length = reach * 0.42;
    const [x, y] = [Math.cos(scene.missingAt) * length, Math.sin(scene.missingAt) * length];
    const [a, b] = [X(x), Y(y)];
    const tip = Math.atan2(b - Y(0), a - X(0));
    ctx.strokeStyle = ctx.fillStyle = colours.text;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(X(0), Y(0));
    ctx.lineTo(a, b);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(a + 8 * Math.cos(tip), b + 8 * Math.sin(tip));
    ctx.lineTo(a + 5 * Math.cos(tip + 2.2), b + 5 * Math.sin(tip + 2.2));
    ctx.lineTo(a + 5 * Math.cos(tip - 2.2), b + 5 * Math.sin(tip - 2.2));
    ctx.fill();
  }

  function scaleBar(h, k, reach) {
    const metres = reach < 0.5 ? 0.05 : reach < 5 ? 0.5 : 2;
    ctx.fillStyle = ctx.strokeStyle = colours.muted;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(12, h - 22);
    ctx.lineTo(12, h - 17);
    ctx.lineTo(12 + metres * k, h - 17);
    ctx.lineTo(12 + metres * k, h - 22);
    ctx.stroke();
    ctx.font = "11px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(metres < 1 ? `${metres * 100} cm` : `${metres} m`, 12, h - 5);
  }

  const redraw = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(draw);
  };
  new ResizeObserver(redraw).observe(canvas);

  return {
    // A track may bring its own stop, the radius in metres where it ends.
    // reach: half of the picture, in metres, if the event wants its own.
    // wait: how long the particle sits in the centre before it decays, in ms.
    show(event, wait, rng) {
      const reach = event.reach ?? reachOf(event.id);
      const tracks = event.tracks.map((t) => {
        const { name, kind, charge } = species(t.id);
        const stop = t.stop ? { r: t.stop, hit: null } : stopFor(kind, Math.hypot(t.p[1], t.p[2]), rng());
        const path = trace({ at: t.at, p: t.p, charge: charge / 3 }, Math.min(stop.r, reach * 1.5));
        const steps = path.points;
        const length = steps.length > 1 ? (steps.length - 1) * Math.hypot(steps[1][0] - steps[0][0], steps[1][1] - steps[0][1]) : 0;
        const far = steps.reduce((a, b) => (Math.hypot(...b) > Math.hypot(...a) ? b : a));
        return { ...path, far, name, kind, energy: t.p[0], length: Math.max(length, 1e-6), hit: path.curled || stop.r > reach * 1.5 ? null : stop.hit };
      });
      const lost = event.tracks.filter((t) => species(t.id).kind === "neutrino");
      const [px, py] = [1, 2].map((i) => lost.reduce((s, t) => s + t.p[i], 0));
      scene = { id: event.id, tracks, reach, wait, born: performance.now(), longest: Math.max(...tracks.map((t) => t.length)), missing: Math.hypot(px, py), missingAt: Math.atan2(py, px) };
      redraw();
      return scene;
    },
    retheme() {
      colours = readColours();
      redraw();
    },
    setInvisible(on) {
      showInvisible = on;
      redraw();
    },
  };
}
