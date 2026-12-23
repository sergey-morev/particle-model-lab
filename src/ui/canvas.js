// What every drawing needs: the colours of the current theme, a clean sharp canvas, and whether the reader asked for less motion.
const less = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
export const still = () => less.matches;

export const colour = (name) => getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();

// Wipes the canvas and sets it up in CSS pixels, with small centred text.
export function prepare(canvas) {
  const { clientWidth: w, clientHeight: h } = canvas;
  const ratio = Math.min(devicePixelRatio || 1, 3);
  const [width, height] = [Math.round(w * ratio), Math.round(h * ratio)];
  if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
  const ctx = canvas.getContext("2d");
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.font = "11px system-ui, sans-serif";
  ctx.textAlign = "center";
  return { ctx, w, h };
}

export function say(ctx, text, x, y, name = "text", font = "12px") {
  ctx.fillStyle = colour(name);
  ctx.font = `${font} system-ui, sans-serif`;
  ctx.fillText(text, x, y);
}
