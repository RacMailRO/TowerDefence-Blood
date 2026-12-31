// The time of day. A match starts in the morning and the light goes round once every nine minutes of play: day, dusk, night, dawn.
const ROUND = 540, DUSK = 170, DARK = 235, DAWN = 400, DAY = 465;
const smooth = x => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
const NOON = [1, 1, 1], LOW = [1.02, .70, .50], MOON = [.32, .39, .60], GLOOM = [.62, .60, .76];

/** How dark it is after `clock` seconds of play, from 0 to 1. `mode`: "zi" and "noapte" stand still, anything else goes round. */
export function darkness(clock, mode) {
  if (mode === "zi") return 0; if (mode === "noapte") return 1;
  const t = clock % ROUND; return t < DAWN ? smooth((t - DUSK) / (DARK - DUSK)) : 1 - smooth((t - DAWN) / (DAY - DAWN));
}
/** The light that falls on everything at that darkness: white, then the orange of a low sun, then the blue of the moon, stronger over `black` ground. */
export const daylight = (dark, black) => dark < .45 ? mix(NOON, LOW, smooth(dark / .45)) : mix(LOW, black ? GLOOM : MOON, smooth((dark - .45) / .55));
/** Lamps come on one after another while the sun goes down. */
export const lampsAt = dark => smooth((dark - .3) / .45);
