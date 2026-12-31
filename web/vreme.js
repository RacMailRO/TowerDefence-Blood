// The weather of a wave: what it is called, what it does and its sound. The rules are in game/weather.blood, the look in render.js.
const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`, CLOUD = "M7 13a4 4 0 0 1-.4-8A5.5 5.5 0 0 1 17 5.6 3.7 3.7 0 0 1 17.5 13z";
export const WEATHER = [null,
  { name: "Ceață", icon: icon(`${CLOUD}M4 15h16v1.8H4zM6 18h12v1.8H6zM9 21h7v1.8H9z`), short: "Raza turelelor scade cu 20%, în afară de cele de lângă un radar.", ready: "Pune un radar lângă turele: cele din raza lui văd la fel de departe ca pe vreme bună." },
  { name: "Ploaie", icon: icon(`${CLOUD}M7.5 15h2l-1.5 5h-2zM12.5 15h2L13 21h-2zM17 15h2l-1.5 5h-2z`), short: "Tesla lovește cu 30% mai tare, flăcările cu 30% mai slab.", ready: "Întărește turnurile Tesla." },
  { name: "Furtună de nisip", icon: icon("M3 6h12a2 2 0 1 0-2-2h-2a4 4 0 1 1 4 4H3zM3 11h16a3.5 3.5 0 1 1-3.5 3.5h2A1.5 1.5 0 1 0 19 13H3zM3 16h8a3 3 0 1 1-3 3h2a1 1 0 1 0 1-1H3z"), short: "Laserul pierde 25% din daune, aeronavele zboară cu 20% mai încet.", ready: "Nu te baza doar pe lasere." },
  { name: "Viscol", icon: icon("M11 2h2v5l3-2 1 1.7L13.5 9v2l2-1 3-2.5L20 9l-3 2h5v2h-5l3 2-1.5 1.5-3-2.5-2-1v2l3.5 2.3-1 1.7-3-2v5h-2v-5l-3 2-1-1.7 3.5-2.3v-2l-2 1-3 2.5L4 15l3-2H2v-2h5L4 9l1.5-1.5 3 2.5 2 1V9L7 6.7 8 5l3 2z"), short: "Turelele trag cu 10% mai rar, dar ce merge pe sol sau pe apă e cu 15% mai lent.", ready: "Armele care lovesc grupuri au mai mult timp." },
  { name: "Ploaie de cenușă", icon: icon("M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 1-3-1-6 1-10zM4 20h3v2H4zM10 19h3v2h-3zM16 20h3v2h-3z"), short: "Raza turelelor scade cu 10%, flăcările ard cu 30% mai tare.", ready: "Aruncătoarele de flăcări sunt la ele acasă." },
];
/** The words for what the weather does to one turret, from the factors that the game gives. */
export const bearing = (kind, [range, damage, rate]) => [[range, "rază"], [damage, "daune"], [rate, "viteză de tragere"]].filter(([x]) => Math.abs(x - 1) > .001).map(([x, what]) => `${WEATHER[kind].name}: ${x > 1 ? "+" : "\u2212"}${Math.round(Math.abs(x - 1) * 100)}% ${what}`);

/** Lightning in the rain: `flash(now)` is how bright the sky is, and `thunder` runs a little after each one. Never two within nine seconds. */
export function createStorm(thunder) {
  let next = 0, lit = 0;
  return { flash(now, kind, hush) {
    if (kind !== 2 || hush) { next = Math.max(next, now + 4000); return 0; }
    if (now > next) { lit = now; next = now + 9000 + Math.random() * 14000; setTimeout(thunder, 500 + Math.random() * 1600); }
    const t = (now - lit) / 1000; return lit && t < .7 ? Math.exp(-t * 6) : 0;
  } };
}

/** The sound of the weather, made of filtered noise: `set(kind, out)` fades from one to the next. */
export function createGale(ctx, out) {
  const n = ctx.sampleRate * 5, noise = ctx.createBuffer(2, n, ctx.sampleRate); let now = 0, playing;
  for (let c = 0; c < 2; c++) { const d = noise.getChannelData(c); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; const m = 4000; for (let i = 0; i < m; i++) { const k = i / m; d[i] = d[i] * k + d[n - m + i] * (1 - k); } }
  // for each kind: filter, its middle, width, loudness, and how far and how often it swells
  const BEDS = [[], [["lowpass", 240, .5, .05, .3, .09]], [["highpass", 2600, .4, .026, .12, .13], ["bandpass", 700, .5, .05, .2, .07]], [["bandpass", 520, .8, .15, .5, .16], ["highpass", 3800, .5, .017, .5, .23]], [["bandpass", 420, 1.6, .20, .55, .19], ["bandpass", 1250, 3.5, .05, .7, .11]], [["lowpass", 170, .6, .11, .4, .1]]];
  return {
    set(kind) {
      if (kind === now) return; now = kind; const t = ctx.currentTime;
      if (playing) { const { g, all } = playing; g.gain.setTargetAtTime(0, t, .7); all.forEach(s => s.stop(t + 4)); playing = null; }
      if (!kind) return;
      const g = new GainNode(ctx, { gain: 0 }), all = []; g.connect(out); g.gain.setTargetAtTime(1, t, 1.1);
      for (const [type, frequency, Q, gain, swell, every] of BEDS[kind]) {
        const s = new AudioBufferSourceNode(ctx, { buffer: noise, loop: true, loopEnd: 5 - 4000 / ctx.sampleRate }), f = new BiquadFilterNode(ctx, { type, frequency, Q }), v = new GainNode(ctx, { gain }), lfo = new OscillatorNode(ctx, { frequency: every }), deep = new GainNode(ctx, { gain: gain * swell }), bend = new GainNode(ctx, { gain: frequency * swell * .35 });
        s.connect(f).connect(v).connect(g); lfo.connect(deep).connect(v.gain); lfo.connect(bend).connect(f.frequency); s.start(t, Math.random() * 4); lfo.start(t); all.push(s, lfo);
      }
      playing = { g, all };
    },
    thunder(echo) {
      const t = ctx.currentTime, s = new AudioBufferSourceNode(ctx, { buffer: noise, playbackRate: .5 }), f = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 900, Q: .4 }), v = new GainNode(ctx, { gain: 0 }), send = new GainNode(ctx, { gain: .5 });
      f.frequency.setTargetAtTime(90, t + .05, .5); v.gain.setValueAtTime(0, t);
      for (const [at, to, over] of [[.02, .5, .02], [.25, .2, .12], [.5, .36, .06], [.95, .15, .2], [1.4, .24, .1], [2.1, 0, .7]]) v.gain.setTargetAtTime(to, t + at, over);
      s.connect(f).connect(v).connect(out); v.connect(send).connect(echo); s.start(t, Math.random() * 2, 3); s.stop(t + 5);
    },
  };
}
