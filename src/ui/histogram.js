// A histogram with a window the reader drags out over it.
const PAD = { left: 38, right: 10, top: 12, bottom: 34 };

export function createHistogram(canvas, tip, onWindow) {
  const ctx = canvas.getContext("2d");
  // snap: the smallest step of the window; ticks: distance between axis labels; curve: events per GeV at a mass, or null.
  let data = { bins: [], range: [2, 5], width: 0.05, window: null, snap: 0.01, ticks: 0.5, label: "", curve: null };
  let hover = -1;
  let frame = 0;
  let box = { w: 0, h: 0 };

  const span = () => data.range[1] - data.range[0];
  const X = (m) => PAD.left + ((m - data.range[0]) / span()) * (box.w - PAD.left - PAD.right);
  const massAt = (e) => {
    const x = e.clientX - canvas.getBoundingClientRect().left;
    const m = data.range[0] + ((x - PAD.left) / (box.w - PAD.left - PAD.right)) * span();
    return Math.min(data.range[1], Math.max(data.range[0], Math.round(m / data.snap) * data.snap));
  };

  function draw() {
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.min(devicePixelRatio || 1, 3);
    box = { w: rect.width, h: rect.height };
    canvas.width = Math.round(box.w * ratio);
    canvas.height = Math.round(box.h * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const style = getComputedStyle(document.documentElement);
    const colour = (name) => style.getPropertyValue(`--${name}`).trim();
    const floor = box.h - PAD.bottom;
    const curve = [];
    if (data.curve && data.window) {
      const [a, b] = data.window;
      for (let i = 0; i <= 200; i++) {
        const m = a + ((b - a) * i) / 200;
        curve.push([m, data.curve(m) * data.width]);
      }
    }
    const most = Math.max(4, ...data.bins, ...curve.map(([, n]) => n));
    const step = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].find((s) => most / s <= 5) ?? 2000;
    const top = Math.ceil(most / step) * step;
    const Y = (n) => floor - (n / top) * (floor - PAD.top);

    ctx.clearRect(0, 0, box.w, box.h);
    ctx.font = "11px system-ui, sans-serif";
    if (data.window) {
      const [a, b] = data.window;
      const strip = (from, to, alpha) => {
        const [l, r] = [Math.max(data.range[0], from), Math.min(data.range[1], to)].map(X);
        ctx.fillStyle = colour("accent") + alpha;
        if (r > l) ctx.fillRect(l, PAD.top, r - l, floor - PAD.top);
      };
      strip(a, b, "30");
      strip(2 * a - b, a, "10");
      strip(b, 2 * b - a, "10");
    }
    ctx.textAlign = "right";
    for (let n = 0; n <= top; n += step) {
      ctx.fillStyle = colour("border");
      ctx.fillRect(PAD.left, Math.round(Y(n)), box.w - PAD.left - PAD.right, 1);
      ctx.fillStyle = colour("muted");
      ctx.fillText(String(n), PAD.left - 6, Y(n) + 4);
    }
    data.bins.forEach((n, i) => {
      if (!n) return;
      const m = data.range[0] + i * data.width;
      const [l, r] = [X(m), X(m + data.width)];
      const middle = m + data.width / 2;
      const inside = !data.window || (middle > data.window[0] && middle < data.window[1]);
      ctx.fillStyle = colour(inside ? "accent" : "neutrino");
      ctx.globalAlpha = hover === i ? 0.7 : 1;
      ctx.fillRect(l + 0.5, Y(n), Math.max(1, r - l - 1), floor - Y(n));
      ctx.globalAlpha = 1;
    });
    if (curve.length) {
      ctx.beginPath();
      for (const [m, n] of curve) ctx.lineTo(X(m), Y(n));
      ctx.strokeStyle = colour("text");
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.fillStyle = colour("muted");
    ctx.textAlign = "center";
    for (let m = data.range[0]; m <= data.range[1] + 1e-9; m += data.ticks) ctx.fillText(m.toFixed(data.ticks < 1 ? 1 : 0), X(m), floor + 15);
    ctx.fillText(data.label, PAD.left + (box.w - PAD.left - PAD.right) / 2, floor + 30);
  }

  const redraw = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(draw);
  };
  new ResizeObserver(redraw).observe(canvas);

  let from = null;
  canvas.addEventListener("pointerdown", (e) => {
    from = massAt(e);
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (from !== null) {
      const to = massAt(e);
      if (Math.abs(to - from) >= 2 * data.snap) onWindow([Math.min(from, to), Math.max(from, to)]);
    }
    const i = Math.floor((massAt(e) - data.range[0]) / data.width + 1e-9);
    hover = i >= 0 && i < data.bins.length ? i : -1;
    tip.hidden = hover < 0;
    if (hover >= 0) {
      const m = data.range[0] + i * data.width;
      const digits = data.snap < 0.1 ? 2 : 1;
      tip.textContent = `${m.toFixed(digits)}–${(m + data.width).toFixed(digits)} GeV: ${data.bins[i]} events`;
    }
    redraw();
  });
  const stop = () => { from = null; };
  canvas.addEventListener("pointerup", stop);
  canvas.addEventListener("pointercancel", stop);
  canvas.addEventListener("pointerleave", () => {
    hover = -1;
    tip.hidden = true;
    redraw();
  });

  return {
    show(next) {
      data = next;
      redraw();
    },
    redraw,
  };
}
