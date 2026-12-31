import { createMusic } from "./music.js"; import { createGale } from "./vreme.js";
// Plays the samples that game/sound.blood computes. The browser allows sound only after the first click or key.
export const S = { mg: 0, cannon: 1, hit: 2, boom: 3, cryo: 4, build: 5, work: 6, ready: 7, sell: 8, wave: 9, leak: 10, won: 11, lost: 12, denied: 13, wind: 14, heavy: 15, laser: 16, rocket: 17, tesla: 18, flame: 19, arty: 20, boss: 21, shield: 22, jam: 23, flak: 24, rail: 25, pulse: 26, toss: 27, buzz: 28 };
//                gain, shortest gap between two (s), voices at once, how much of it echoes off the land
const MIX = [[.173, .055, 5, .25], [.341, .05, 5, .5], [.27, .05, 5, .4], [.56, .08, 4, .6], [.462, .12, 3, .25], [.406, 0, 3, .2], [.11, .08, 3, .1], [.464, .05, 3, .15], [.465, 0, 2, .15], [.42, 0, 1, .7], [.468, .3, 1, .3], [.55, 0, 1, .4], [.45, 0, 1, .5], [.24, .1, 1, 0], [.1, 0, 1, 0],
  [.245, .06, 5, .3], [.195, .16, 3, .1], [.21, .09, 4, .4], [.162, .08, 4, .3], [.22, .18, 3, .15], [.42, .08, 4, .7], [.6, 1, 1, .6], [.29, .1, 2, .4], [.377, .3, 2, .3], [.217, .07, 4, .4], [.352, .08, 3, .6], [.2, .08, 3, .35], [.336, .1, 3, .2], [.119, .07, 4, .2]];
const INTERFACE = new Set([S.wave, S.leak, S.won, S.lost, S.denied, S.sell, S.boss]);   // heard the same from anywhere
const RATE = 44100, TAKES = 4;

/** The echo of open land: a few hard reflections, then a dark tail, different in each ear. */
function land(ctx) {
  const n = Math.round(RATE * 1.9), b = ctx.createBuffer(2, n, RATE);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c); let low = 0;
    for (let i = 0; i < n; i++) { const t = i / RATE; low += (Math.random() * 2 - 1 - low) * (.05 + .4 * Math.exp(-t / .16)); d[i] = low * Math.min(1, t / .03) * Math.exp(-t / .42); }
    for (const [t, g] of [[.061, .5], [.097, .38], [.158, .3], [.231, .2], [.342, .13]]) { const at = Math.round((t + c * .007) * RATE); for (let i = 0; i < 160; i++) d[at + i] += (Math.random() * 2 - 1) * g * (1 - i / 160); }
  }
  return b;
}

/** `synth(kind, take, rate)` and `voice(kind, rate)` give samples: an effect, a note of an instrument. Effects and music have a volume each. */
export function createSound(synth, voice) {
  let ctx, master, echo, wind, gale, music, tune = 0, volume = .7, score = .6; const bank = [], last = [], live = MIX.map(() => 0);
  try { const v = parseFloat(localStorage.getItem("td-volum")); if (v >= 0 && v <= 1) volume = v; } catch { /* storage can be blocked */ }
  try { const v = parseFloat(localStorage.getItem("td-muzica")); if (v >= 0 && v <= 1) score = v; } catch { /* storage can be blocked */ }
  const buffer = (k, t) => { const d = synth(k, t, RATE), b = ctx.createBuffer(1, d.length, RATE); b.copyToChannel(d, 0); return b; };
  return {
    get volume() { return volume; },
    set volume(v) { volume = v; if (ctx) master.gain.setTargetAtTime(v * v, ctx.currentTime, .02); try { localStorage.setItem("td-volum", v); } catch { /* not saved */ } },
    get music() { return score; },
    set music(v) { score = v; try { localStorage.setItem("td-muzica", v); } catch { /* not saved */ } },
    /** Every frame: how tense the match is, 0 to 1, and whether it stands still. */
    play_on(tension, hush) { if (this.running) music?.tick(tension, hush, score, this.dance); },
    /** The weather heard behind everything, by its number; 0 is clear. */
    weather(kind) { if (this.running && echo) (gale ??= createGale(ctx, master)).set(kind); },
    thunder() { if (this.running && volume) gale?.thunder(echo); },
    /** False keeps the orchestra playing through the heavy fighting. */
    dance: true,
    get beat() { return music ? [music.level, music.tempo] : [0, 0]; },
    tune(i) { tune = i; music?.tune(i); },
    get running() { return ctx?.state === "running"; },
    start() {
      if (ctx) { if (ctx.state !== "running") ctx.resume(); return; }
      ctx = new AudioContext(); master = ctx.createGain(); master.gain.value = volume * volume;
      const squash = ctx.createDynamicsCompressor(); squash.threshold.value = -14; squash.ratio.value = 6; squash.attack.value = .002; squash.release.value = .18;
      // small speakers can't move the deepest lows, so a little of that room goes to the body of the shots
      const low = new BiquadFilterNode(ctx, { type: "lowshelf", frequency: 95, gain: -3 }), mid = new BiquadFilterNode(ctx, { type: "peaking", frequency: 850, Q: .7, gain: 3.5 });
      master.connect(low).connect(mid).connect(squash).connect(new GainNode(ctx, { gain: 1.5 })).connect(ctx.destination);
      echo = ctx.createConvolver(); echo.buffer = land(ctx); echo.connect(master);
      // One sound at a time, first takes first, so a phone doesn't freeze while they are computed.
      const jobs = []; for (let t = 0; t < TAKES; t++) for (let k = 0; k < MIX.length; k++) if (k !== S.wind && (!t || k < S.build || (k > S.wind && k !== S.boss))) jobs.push([k, t]);
      const next = () => { const j = jobs.shift(); if (!j) return blow(); if (j[1] === 1 && !music) { music = createMusic(ctx, squash, k => voice(k, RATE), RATE); music.tune(tune); } (bank[j[0]] ??= []).push(buffer(...j)); setTimeout(next); };
      const blow = () => { wind = ctx.createBufferSource(); wind.buffer = buffer(S.wind, 0); wind.loop = true; const g = ctx.createGain(); g.gain.value = MIX[S.wind][0]; wind.connect(g).connect(master); wind.start(); };
      next();
    },
    /** `side` is -1 left to 1 right, `near` 0 to 1. */
    play(kind, side = 0, near = 1) {
      if (!this.running || !volume || !bank[kind]) return;
      const [gain, gap, most, wet] = MIX[kind], now = ctx.currentTime;
      if (live[kind] >= most || now - (last[kind] ?? -9) < gap) return;
      last[kind] = now; live[kind]++;
      if (INTERFACE.has(kind)) { side = 0; near = 1; }
      const src = ctx.createBufferSource(), g = ctx.createGain(), pan = ctx.createStereoPanner();
      src.buffer = bank[kind][Math.floor(Math.random() * bank[kind].length)];
      if (!INTERFACE.has(kind)) src.playbackRate.value = .91 + Math.random() * .16;
      g.gain.value = gain * near; pan.pan.value = Math.max(-.8, Math.min(.8, side * .7));
      // far away the highs get lost in the air and the echo takes over
      const air = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 900 + 17000 * near * near, Q: .3 }), send = new GainNode(ctx, { gain: wet * (1.3 - .6 * near) });
      src.connect(g).connect(air).connect(pan).connect(master); if (wet) pan.connect(send).connect(echo);
      src.onended = () => { live[kind]--; pan.disconnect(); send.disconnect(); }; src.start();
    },
  };
}
