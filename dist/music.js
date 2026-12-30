// The score. It has no fixed length: every sixteenth is decided just before it sounds, from how tense things are on the map.
// Tension changes the tempo, who plays and how densely. The instruments come from game/music.blood, one note each, all on D.
const PAD = 0, CELLO = 1, TAIKO = 2, TOM = 3, SNARE = 4, SAND = 5, BRASS = 6, BASS = 7, THEME = 8, SWELL = 9, VIOLIN = 10, VOICES = 11;
// Chords as semitones from D, minor: eight bars, then eight that lean elsewhere, then the first again with another ending.
const I = [0, 3, 7], IV = [-7, -4, 0], V = [-5, -1, 2], VI = [-4, 0, 3], VII = [-2, 2, 5], III = [-9, -5, -2], II = [2, 5, 8];
const FORM = [[I, I, VI, VII, I, IV, VI, V], [IV, IV, I, I, VI, III, II, V], [I, VII, VI, VI, IV, I, II, V]];
// The theme, as [sixteenth, semitone, length in sixteenths] over four bars. It is played by itself when it is quiet, by the horns when it is not.
const THEMES = [[[0, 0, 12], [12, 2, 4], [16, 3, 16], [32, 0, 8], [40, -2, 8], [48, -5, 16]], [[0, 7, 8], [8, 5, 4], [12, 3, 4], [16, 2, 16], [32, 3, 8], [40, 2, 8], [48, 0, 16]]];
const TAIKOS = ["x...............", "x.......x.....x.", "x..x..x.x..x..x.", "x.xx..x.x.xx.xx."], TOMS = ["", "......o.......o.", "..o..o....o..o.o", ".o..oo.o.o..o.oo"];

/** `out` is where the music goes, `make(kind)` gives the samples of an instrument. */
export function createMusic(ctx, out, make, rate) {
  const notes = [], bus = new GainNode(ctx, { gain: 0 }), veil = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 16000, Q: .4 }), hall = ctx.createConvolver(), wet = new GainNode(ctx, { gain: .5 });
  const n = Math.round(rate * 2.6), room = ctx.createBuffer(2, n, rate);
  for (let c = 0; c < 2; c++) { const d = room.getChannelData(c); let low = 0; for (let i = 0; i < n; i++) { const t = i / rate; low += (Math.random() * 2 - 1 - low) * (.12 + .5 * Math.exp(-t / .5)); d[i] = low * Math.min(1, t / .015) * Math.exp(-t / .6); } }
  hall.buffer = room; bus.connect(veil).connect(out); hall.connect(wet).connect(veil);
  let level = 0, at = 0, step = 0, seen = 0, key = 0, playing = false, tier = 0;
  /** One note: instrument, time, semitones from its D, loudness, place from left to right, share sent to the hall, length (s). */
  function note(kind, time, semi, gain, side = 0, far = .35, length = 0) {
    const b = notes[kind]; if (!b || gain < .004) return;
    const src = new AudioBufferSourceNode(ctx, { buffer: b, playbackRate: 2 ** ((semi + (kind === TAIKO || kind === TOM || kind === SNARE || kind === SAND || kind === SWELL ? 0 : key)) / 12) }), g = new GainNode(ctx, { gain }), pan = new StereoPannerNode(ctx, { pan: side }), send = new GainNode(ctx, { gain: far });
    const t = Math.max(ctx.currentTime, time + (Math.random() - .5) * .009); src.connect(g).connect(pan).connect(bus); pan.connect(send).connect(hall); src.start(t);
    if (length) { g.gain.setValueAtTime(gain, t + length); g.gain.setTargetAtTime(0, t + length, .12); src.stop(t + length + .7); }
    src.onended = () => { pan.disconnect(); send.disconnect(); };
  }
  function sixteenth(time, beat) {
    const s = step % 16, bar = Math.floor(step / 16), part = Math.floor(bar / 8) % 4, form = FORM[[0, 1, 0, 2][part]], chord = form[bar % 8], root = chord[0], next = form[(bar + 1) % 8], L = level, on = (from, to = from + .15) => Math.min(1, Math.max(0, (L - from) / (to - from)));
    const human = .86 + Math.random() * .28, barTime = beat * 16;
    if (s === 0) {
      tier = L < .2 ? 0 : L < .42 ? 1 : L < .68 ? 2 : 3;
      for (const [i, c] of chord.entries()) note(PAD, time, c + (i && bar % 2 ? 0 : 0), (.085 - .035 * on(.4, .8)) * (i ? .9 : 1.1), [-.4, .35, .05][i], .6, Math.min(barTime * 1.02, 5.5));
      note(BASS, time, root < -5 ? root + 12 : root, .2 + .06 * on(.3), 0, .1, Math.min(barTime * .95, 3));
      if (L > .6 && (bar % 2 === 0 || L > .85)) note(BRASS, time, root < -5 ? root + 12 : root, .17 * on(.58, .85) + .05, .15, .5, Math.min(barTime * .9, 2.6));
      if (bar % 8 === 7 && L > .3) note(SWELL, time + barTime - notes[SWELL].duration, 0, .1 * on(.25, .6), -.2, .4);
    }
    // the theme: alone in the quiet, on the horns in the second half of each part
    const line = THEMES[part % 2], when = step % 64;
    if (part !== 1 && (L < .3 ? bar % 8 < 4 : bar % 8 >= 4 || L > .75)) for (const [k, semi, long] of line) if (k === when) { note(THEME, time, semi, L < .3 ? .13 : .15, -.15, .7, long * beat * .92); if (L > .55) note(THEME, time, semi - 12, .13 * on(.5), .2, .5, long * beat * .92); }
    // cellos: a pulse at first, then running sixteenths that lean on the beat
    if (L > .22 && (s % 2 === 0 || L > .5)) {
      const run = [0, 0, 1, 0, 2, 0, 1, 0, 0, 0, 1, 0, 2, 1, 0, 1][s], semi = tier < 2 ? root : chord[run], lean = s % 8 === 0 ? 1 : s % 4 === 0 ? .8 : s % 2 === 0 ? .62 : .45;
      note(CELLO, time, semi < -6 ? semi + 12 : semi, .21 * on(.18, .4) * lean * human, .28, .25); if (L > .62) note(CELLO, time, semi + 12, .11 * on(.6) * lean * human, -.3, .3);
    }
    if (L > .18) { if (TAIKOS[tier][s] === "x") note(TAIKO, time, s ? .6 : 0, (.24 + .16 * L) * (s ? .72 : 1) * human, s % 4 ? .15 : -.05, .4); if (TOMS[tier]?.[s] === "o") note(TOM, time, [0, 2, -2, 4][s % 4], .13 * (.5 + L) * human, s % 3 ? .4 : -.4, .35); }
    if (L > .1 && (tier < 2 ? s % 4 === 0 : s % 2 === 0 || tier > 2)) note(SAND, time, s % 4 ? 3 : 0, (.05 + .05 * L) * (s % 4 === 2 ? 1.2 : .8) * human, .3, .1);
    if (L > .48 && (s === 4 || s === 12 || (L > .72 && [7, 10, 15].includes(s)))) note(SNARE, time, 0, (s % 8 === 4 ? .15 : .07) * on(.45, .7) * human, -.1, .35);
    if (L > .5 && bar % 4 === 3 && s >= 12) { note(TOM, time, 12 - s, .1 + .04 * (s - 11), (s - 13.5) * .3, .4); if (L > .7) note(SNARE, time + beat / 2, 0, .05 + .02 * (s - 11), .1, .3); }
    if (L > .7) note(VIOLIN, time, chord[(s >> 2) % 3 === 0 ? 2 : (s >> 2) % 3], .045 * on(.68, .9) * (s % 4 ? .7 : 1), -.45, .5);
    if (L > .82 && (s === 6 || s === 11) && bar % 2) note(BRASS, time, next[0] < -5 ? next[0] + 12 : next[0], .1, .2, .4, beat * 2.2);
    step++;
  }
  // one instrument at a time, so the page never stops for them; the quiet ones first, and the music starts with those
  const jobs = [PAD, BASS, THEME, SAND, CELLO, TAIKO, TOM, SNARE, SWELL, BRASS, VIOLIN], prepare = () => { const k = jobs.shift(); if (k === undefined) { at = ctx.currentTime + .15; playing = true; return; } const d = make(k), b = ctx.createBuffer(1, d.length, rate); b.copyToChannel(d, 0); notes[k] = b; setTimeout(prepare, 15); };
  prepare();
  return {
    get level() { return level; }, get tempo() { return 74 + 66 * level; },
    /** Another map, another key. */
    tune(i) { key = [0, -2, 3, -4, 1, -5][i % 6]; step = 0; },
    /** Called every frame: `tension` 0 to 1, `hush` while the match stands still, `volume` 0 to 1. */
    tick(tension, hush, volume) {
      const now = ctx.currentTime, dt = Math.min(now - seen, 1); seen = now; if (!playing || dt <= 0) return;
      level += (tension - level) * (1 - Math.exp(-dt / (tension > level ? 2.2 : 7)));   // quick to rise, slow to settle
      bus.gain.setTargetAtTime(volume * volume, now, .25); wet.gain.setTargetAtTime(.5 * volume * volume, now, .25); veil.frequency.setTargetAtTime(hush ? 650 : 16000, now, .3);
      if (at < now) at = now + .05;   // the page was asleep
      if (!volume) { at = now + .1; return; }
      while (at < now + .22) { const beat = 60 / (74 + 66 * level) / 4; sixteenth(at, beat); at += beat; }
    },
  };
}
