// Plays the samples that game/sound.blood computes. The browser allows sound only after the first click or key.
export const S = { mg: 0, cannon: 1, hit: 2, boom: 3, cryo: 4, build: 5, work: 6, ready: 7, sell: 8, wave: 9, leak: 10, won: 11, lost: 12, denied: 13, wind: 14, heavy: 15, laser: 16, rocket: 17, tesla: 18, flame: 19, arty: 20, boss: 21, shield: 22, jam: 23, flak: 24, rail: 25, pulse: 26, toss: 27, buzz: 28 };
//                gain, shortest gap between two (s), voices at once
const MIX = [[.20, .055, 5], [.55, .05, 5], [.42, .05, 5], [.75, .08, 4], [.32, .12, 3], [.5, 0, 3], [.28, .08, 3], [.42, .05, 3], [.4, 0, 2], [.34, 0, 1], [.34, .3, 1], [.42, 0, 1], [.42, 0, 1], [.25, .1, 1], [.10, 0, 1],
  [.36, .06, 5], [.12, .16, 3], [.36, .09, 4], [.30, .08, 4], [.26, .18, 3], [.62, .08, 4], [.6, 1, 1], [.38, .1, 2], [.45, .3, 2], [.3, .07, 4], [.5, .08, 3], [.3, .08, 3], [.3, .1, 3], [.13, .07, 4]];
const INTERFACE = new Set([S.wave, S.leak, S.won, S.lost, S.denied, S.sell, S.boss]);   // heard the same from anywhere
const RATE = 44100, TAKES = 3;

export function createSound(synth) {   // synth(kind, take, rate) -> Float32Array
  let ctx, master, wind, volume = .7; const bank = [], last = [], live = MIX.map(() => 0);
  try { const v = parseFloat(localStorage.getItem("td-volum")); if (v >= 0 && v <= 1) volume = v; } catch { /* storage can be blocked */ }
  const buffer = (k, t) => { const d = synth(k, t, RATE), b = ctx.createBuffer(1, d.length, RATE); b.copyToChannel(d, 0); return b; };
  return {
    get volume() { return volume; },
    set volume(v) { volume = v; if (ctx) master.gain.setTargetAtTime(v * v, ctx.currentTime, .02); try { localStorage.setItem("td-volum", v); } catch { /* not saved */ } },
    get running() { return ctx?.state === "running"; },
    start() {
      if (ctx) { if (ctx.state !== "running") ctx.resume(); return; }
      ctx = new AudioContext(); master = ctx.createGain(); master.gain.value = volume * volume;
      const squash = ctx.createDynamicsCompressor(); squash.threshold.value = -14; squash.ratio.value = 6; squash.attack.value = .002; squash.release.value = .18;
      master.connect(squash).connect(ctx.destination);
      // One sound at a time, first takes first, so a phone doesn't freeze while they are computed.
      const jobs = []; for (let t = 0; t < TAKES; t++) for (let k = 0; k < MIX.length; k++) if (k !== S.wind && (!t || k < S.build || (k > S.wind && k !== S.boss))) jobs.push([k, t]);
      const next = () => { const j = jobs.shift(); if (!j) return blow(); (bank[j[0]] ??= []).push(buffer(...j)); setTimeout(next); };
      const blow = () => { wind = ctx.createBufferSource(); wind.buffer = buffer(S.wind, 0); wind.loop = true; const g = ctx.createGain(); g.gain.value = MIX[S.wind][0]; wind.connect(g).connect(master); wind.start(); };
      next();
    },
    /** `side` is -1 left to 1 right, `near` 0 to 1. */
    play(kind, side = 0, near = 1) {
      if (!this.running || !volume || !bank[kind]) return;
      const [gain, gap, most] = MIX[kind], now = ctx.currentTime;
      if (live[kind] >= most || now - (last[kind] ?? -9) < gap) return;
      last[kind] = now; live[kind]++;
      if (INTERFACE.has(kind)) { side = 0; near = 1; }
      const src = ctx.createBufferSource(), g = ctx.createGain(), pan = ctx.createStereoPanner();
      src.buffer = bank[kind][Math.floor(Math.random() * bank[kind].length)];
      if (!INTERFACE.has(kind)) src.playbackRate.value = .94 + Math.random() * .12;
      g.gain.value = gain * near; pan.pan.value = Math.max(-.8, Math.min(.8, side * .7));
      src.connect(g).connect(pan).connect(master); src.onended = () => { live[kind]--; pan.disconnect(); }; src.start();
    },
  };
}
