// What pure chance gave: how many plays ended with each count in the window, with the reader's own count marked.
export function createChance(canvas) {
  let now = null;
  function redraw() {
    if (!now) return;
    const colour = (name) => getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();
    const { clientWidth: w, clientHeight: h } = canvas;
    const ratio = Math.min(devicePixelRatio || 1, 3);
    Object.assign(canvas, { width: Math.round(w * ratio), height: Math.round(h * ratio) });
    const ctx = canvas.getContext("2d");
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.font = "11px system-ui, sans-serif";
    ctx.textAlign = "center";
    const { counts, yours } = now;
    const [floor, top, step] = [h - 34, 24, (w - 12) / counts.length];
    const most = Math.max(1, ...counts);
    const every = Math.ceil(counts.length / 20);
    counts.forEach((n, k) => {
      const x = 6 + k * step;
      const height = n ? Math.max(1.5, (n / most) * (floor - top)) : 0;
      ctx.fillStyle = colour(k >= yours ? "force" : "neutrino");
      ctx.fillRect(x + 1, floor - height, Math.max(1, step - 2), height);
      ctx.fillStyle = colour("muted");
      if (k % every === 0) ctx.fillText(k, x + step / 2, floor + 14);
    });
    ctx.fillRect(6, floor, w - 12, 1);
    ctx.fillText("Events in the window by chance", w / 2, h - 4);
    const x = 6 + (yours + 0.5) * step;
    ctx.fillStyle = colour("text");
    ctx.fillRect(x - 0.5, top - 4, 1, floor - top + 4);
    ctx.font = "600 12px system-ui, sans-serif";
    ctx.fillText(`yours: ${yours}`, Math.min(w - 34, Math.max(34, x)), 13);
  }
  new ResizeObserver(redraw).observe(canvas);
  return { show(next) { now = next; redraw(); }, redraw };
}
