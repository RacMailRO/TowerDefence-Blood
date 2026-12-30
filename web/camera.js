// What part of the map is on screen. `zoom` is CSS pixels per map unit.
const clamp = (v, a, b) => Math.min(Math.max(v, a), b), MAX = 2.2;
export function createCamera(canvas) {
  const c = { x: 0, y: 0, zoom: 1, w: 1, h: 1 };
  let world = [1, 1], goal = 1, hold = null;   // hold: the map point that stays under the pointer while zooming
  const fit = () => Math.max(c.w / world[0], c.h / world[1]);
  const top = () => Math.max(MAX, fit());
  const settle = () => { const hw = c.w / c.zoom / 2, hh = c.h / c.zoom / 2; c.x = clamp(c.x, hw, world[0] - hw); c.y = clamp(c.y, hh, world[1] - hh); };
  c.toMap = (px, py) => [c.x + (px - c.w / 2) / c.zoom, c.y + (py - c.h / 2) / c.zoom];
  c.toScreen = (x, y) => [(x - c.x) * c.zoom + c.w / 2, (y - c.y) * c.zoom + c.h / 2];
  c.open = (w, h, x, y) => { world = [w, h]; c.w = canvas.clientWidth; c.h = canvas.clientHeight; goal = c.zoom = Math.max(fit(), Math.min(1, fit() * 1.6)); c.x = x; c.y = y; hold = null; settle(); };
  c.pan = (dx, dy) => { hold = null; goal = c.zoom; c.x -= dx / c.zoom; c.y -= dy / c.zoom; settle(); };
  c.go = (x, y) => { hold = null; goal = c.zoom; c.x = x; c.y = y; settle(); };
  c.zoomBy = (k, px = c.w / 2, py = c.h / 2) => { goal = clamp(goal * k, fit(), top()); hold = { at: c.toMap(px, py), px, py }; };
  /** Two fingers: scale by k around (px, py), which moved by (dx, dy). */
  c.pinch = (k, px, py, dx, dy) => { const at = c.toMap(px - dx, py - dy); hold = null; goal = c.zoom = clamp(c.zoom * k, fit(), top()); c.x = at[0] - (px - c.w / 2) / c.zoom; c.y = at[1] - (py - c.h / 2) / c.zoom; settle(); };
  c.whole = () => { goal = fit(); hold = { at: [c.x, c.y], px: c.w / 2, py: c.h / 2 }; };
  c.limits = () => [goal <= fit() * 1.001, goal >= top() * .999];
  c.update = (dt, calm) => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (w !== c.w || h !== c.h) { c.w = w; c.h = h; goal = clamp(goal, fit(), top()); c.zoom = clamp(c.zoom, fit(), top()); }
    if (hold) {
      c.zoom = calm || Math.abs(goal / c.zoom - 1) < .002 ? goal : c.zoom * (goal / c.zoom) ** (1 - Math.exp(-dt * 16));
      c.x = hold.at[0] - (hold.px - c.w / 2) / c.zoom; c.y = hold.at[1] - (hold.py - c.h / 2) / c.zoom;
      if (c.zoom === goal) hold = null;
    }
    settle();
  };
  return c;
}
