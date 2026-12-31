// The score. It has no fixed length: every sixteenth is decided just before it sounds, from how tense things are on the map.
// Tension changes the tempo, who plays and how densely: an orchestra while it is low, dance music once the fighting gets heavy. The instruments come from game/music.blood, one note each, all on D.
const PAD = 0, CELLO = 1, TAIKO = 2, TOM = 3, SNARE = 4, SAND = 5, BRASS = 6, BASS = 7, THEME = 8, SWELL = 9, VIOLIN = 10, KICK = 11, SAW = 12, WALL = 13, PLUCK = 14, LEAD = 15, CLAP = 16, HAT = 17, RISER = 18, CRASH = 19;
const UNTUNED = new Set([TAIKO, TOM, SNARE, SAND, SWELL, KICK, CLAP, HAT, RISER, CRASH]), DUCKED = new Set([PAD, SAW, WALL, PLUCK, LEAD]);
// Chords as semitones from D, minor: eight bars, then eight that lean elsewhere, then the first again with another ending.
const I = [0, 3, 7], IV = [-7, -4, 0], V = [-5, -1, 2], VI = [-4, 0, 3], VII = [-2, 2, 5], III = [-9, -5, -2], II = [2, 5, 8];
const FORM = [[I, I, VI, VII, I, IV, VI, V], [IV, IV, I, I, VI, III, II, V], [I, VII, VI, VI, IV, I, II, V]];
// The theme, as [sixteenth, semitone, length in sixteenths] over four bars. It is played by itself when it is quiet, by the horns when it is not.
const THEMES = [[[0, 0, 12], [12, 2, 4], [16, 3, 16], [32, 0, 8], [40, -2, 8], [48, -5, 16]], [[0, 7, 8], [8, 5, 4], [12, 3, 4], [16, 2, 16], [32, 3, 8], [40, 2, 8], [48, 0, 16]]];
const TAIKOS = ["x...............", "x.......x.....x.", "x..x..x.x..x..x.", "x.xx..x.x.xx.xx."], TOMS = ["", "......o.......o.", "..o..o....o..o.o", ".o..oo.o.o..o.oo"];

// The dance half: four chords round and round, a hook over them, and patterns that fill up with tension.
const LOOP = [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5]], HOOK = [[0, 7, 3], [3, 10, 3], [6, 12, 4], [10, 10, 2], [12, 7, 4], [16, 8, 3], [19, 7, 3], [22, 3, 6], [28, 5, 4], [32, 7, 3], [35, 10, 3], [38, 12, 4], [42, 14, 2], [44, 15, 4], [48, 14, 3], [51, 10, 3], [54, 5, 6], [60, 2, 4]];
const STABS = ["x.....x...x.....", "x..x..x...x..x..", "x..x..x.x..x..x."], ARP = [0, 2, 4, 1, 3, 5, 2, 4, 0, 3, 1, 4, 2, 5, 3, 1];
const DANCE_FROM = .42, DANCE_TO = .3;

/** `out` is where the music goes, `make(kind)` gives the samples of an instrument. */
export function createMusic(ctx, out, make, rate) {
  const notes = [], bus = new GainNode(ctx, { gain: 0 }), veil = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 16000, Q: .4 }), hall = ctx.createConvolver(), wet = new GainNode(ctx, { gain: .5 });
  const n = Math.round(rate * 2.6), room = ctx.createBuffer(2, n, rate);
  for (let c = 0; c < 2; c++) { const d = room.getChannelData(c); let low = 0; for (let i = 0; i < n; i++) { const t = i / rate; low += (Math.random() * 2 - 1 - low) * (.12 + .5 * Math.exp(-t / .5)); d[i] = low * Math.min(1, t / .015) * Math.exp(-t / .6); } }
  const pump = new GainNode(ctx), delay = new DelayNode(ctx, { delayTime: .35, maxDelayTime: 1 }), again = new GainNode(ctx, { gain: .38 }), tap = new GainNode(ctx, { gain: .5 });   // the kick pushes the rest down; the plucks answer themselves
  pump.connect(bus); delay.connect(again).connect(delay); delay.connect(tap).connect(pump);
  hall.buffer = room; bus.connect(veil).connect(out); hall.connect(wet).connect(veil);
  let level = 0, at = 0, step = 0, seen = 0, key = 0, playing = false, tier = 0, dance = false, likes = true, since = 0, count = 0;
  /** One note: instrument, time, semitones from its D, loudness, place from left to right, share sent to the hall, length (s). */
  function note(kind, time, semi, gain, side = 0, far = .35, length = 0) {
    const b = notes[kind]; if (!b || gain < .004) return;
    const src = new AudioBufferSourceNode(ctx, { buffer: b, playbackRate: 2 ** ((semi + (UNTUNED.has(kind) ? 0 : key)) / 12) }), g = new GainNode(ctx, { gain }), pan = new StereoPannerNode(ctx, { pan: side }), send = new GainNode(ctx, { gain: far });
    const t = Math.max(ctx.currentTime, time + (kind < KICK ? (Math.random() - .5) * .009 : 0)); src.connect(g).connect(pan).connect(DUCKED.has(kind) ? pump : bus); pan.connect(send).connect(hall); if (kind === PLUCK) pan.connect(delay); src.start(t);
    if (length) { g.gain.setValueAtTime(gain, t + length); g.gain.setTargetAtTime(0, t + length, kind < KICK ? .12 : .025); src.stop(t + length + (kind < KICK ? .7 : .2)); }
    src.onended = () => { pan.disconnect(); send.disconnect(); };
  }
  /** One sixteenth of the dance half. `since` counts its sixteenths: bar 0 is the build-up, the drop comes with bar 1. */
  function club(time, beat) {
    const s = since % 16, bar = Math.floor(since / 16) - 1, L = level, chord = LOOP[(bar + 4) % 4], root = chord[0], heat = Math.min(1, Math.max(0, (L - DANCE_FROM) / (.9 - DANCE_FROM))), part = bar % 16, long = beat * 16;
    const rising = bar < 0 || part === 15, hold = part === 14;   // every sixteenth bar builds up again
    delay.delayTime.setTargetAtTime(beat * 3, time, .05);
    if (rising) {
      if (s === 0) { note(RISER, time + long - notes[RISER].duration, 0, .3, 0, .3); for (const [i, c] of LOOP[3].entries()) note(PAD, time, c, .1, [-.5, .5, 0][i], .5, long); }
      if (s % 4 === 0 || s >= 8 || (s >= 4 && s % 2 === 0)) note(SNARE, time, s * .35, .07 + .011 * s, (s % 2 - .5) * .3, .3);
      if (s >= 12) note(SNARE, time + beat / 2, s * .35 + 1, .06 + .008 * s, .1, .3);
      if (bar >= 0 && s < 12) note(PLUCK, time, [...chord, ...chord.map(c => c + 12)][ARP[s]], .12, (s % 3 - 1) * .5, .3);
      return;
    }
    if (s === 0 && part === 0) { note(CRASH, time, 0, .26, .1, .3); }
    if (s % 4 === 0) { note(KICK, time, 0, .46, 0, 0); pump.gain.cancelScheduledValues(time); pump.gain.setValueAtTime(.22, time); pump.gain.linearRampToValueAtTime(1, time + beat * 3); }
    if (s % 8 === 4) note(CLAP, time, 0, .34 + .08 * heat, .05, .25);
    if (s % 4 === 2) note(HAT, time, 0, .26, .2, .05); else if (heat > .45) note(HAT, time, 2, .08 + .05 * Math.random(), -.25, .05);
    // the bass sits between the kicks, then rolls in sixteenths
    if (s % 4 === 2 || (heat > .3 && s % 4 !== 0)) note(SAW, time, root + (heat > .55 && s % 8 === 7 ? 12 : 0), s % 4 === 2 ? .22 : .16, 0, 0, beat * .9);
    const tones = [...chord, ...chord.map(c => c + 12)]; note(PLUCK, time, tones[ARP[(s + (bar % 2) * 5) % 16]], (.17 + .09 * (s % 4 === 2)) * (1 - .3 * heat), Math.sin(since * .7) * .6, .3);
    if (heat > .15 && STABS[heat < .4 ? 0 : heat < .75 ? 1 : 2][s] === "x") for (const [i, c] of [chord[0], chord[1], chord[2], chord[0] + 12].entries()) note(WALL, time, c, .15 + .09 * heat, [-.6, .6, -.25, .25][i], .25, beat * (s ? 2.2 : 3.4));
    if (heat > .4 && (part >= 4 || heat > .8) && !hold) for (const [k, semi, size] of HOOK) if (k === (bar % 4) * 16 + s) { note(LEAD, time, semi, .27 + .08 * heat, -.1, .4, size * beat * .85); if (heat > .85) note(LEAD, time, semi + 12, .12, .3, .5, size * beat * .85); }
    if (s === 0 && heat < .4) for (const [i, c] of chord.entries()) note(PAD, time, c, .08, [-.5, .5, 0][i], .5, long * .98);
  }
  function sixteenth(time, beat) {
    if (count % 16 === 0) {   // only a new bar changes the band
      if (!dance && likes && level > DANCE_FROM) { dance = true; since = 0; } else if (dance && (level < DANCE_TO || !likes)) { dance = false; step = 0; pump.gain.cancelScheduledValues(time); pump.gain.setValueAtTime(1, time); note(CRASH, time, 0, .16, 0, .5); note(TAIKO, time, 0, .4, 0, .5); }
    }
    count++; if (dance) { club(time, beat); since++; return; }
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
  const jobs = [PAD, BASS, THEME, SAND, CELLO, TAIKO, TOM, SNARE, SWELL, KICK, SAW, CLAP, HAT, PLUCK, RISER, WALL, CRASH, LEAD, BRASS, VIOLIN], prepare = () => { const k = jobs.shift(); if (k === undefined) { at = ctx.currentTime + .15; playing = true; return; } const d = make(k), b = ctx.createBuffer(1, d.length, rate); b.copyToChannel(d, 0); notes[k] = b; setTimeout(prepare, 15); };
  prepare();
  const tempo = () => dance ? 126 + 12 * Math.min(1, Math.max(0, (level - DANCE_TO) / .7)) : 74 + 66 * level;
  return {
    get level() { return level; }, get tempo() { return tempo(); }, get dance() { return dance; },
    /** Another map, another key. */
    tune(i) { key = [0, -2, 3, -4, 1, -5][i % 6]; step = count = since = 0; dance = false; },
    /** Called every frame: `tension` 0 to 1, `hush` while the match stands still, `volume` 0 to 1. */
    tick(tension, hush, volume, club = true) {
      const now = ctx.currentTime, dt = Math.min(now - seen, 1); seen = now; likes = club; if (!playing || dt <= 0) return;
      level += (tension - level) * (1 - Math.exp(-dt / (tension > level ? 2.2 : 7)));   // quick to rise, slow to settle
      bus.gain.setTargetAtTime(volume * volume, now, .25); wet.gain.setTargetAtTime(.5 * volume * volume, now, .25); veil.frequency.setTargetAtTime(hush ? 650 : 16000, now, .3);
      if (at < now) at = now + .05;   // the page was asleep
      if (!volume) { at = now + .1; return; }
      while (at < now + .22) { const beat = 15 / tempo(); sixteenth(at, beat); at += beat; }
    },
  };
}
