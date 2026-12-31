// The composer: every match gets a piece of its own. It picks chords, writes tunes over them and chooses who plays which rhythm; music.js performs it.
// Everything is in minor, in semitones from D, and `key` moves the whole piece. The same seed always gives the same piece.
const I = [0, 3, 7], II = [2, 5, 8], III = [-9, -5, -2], IV = [-7, -4, 0], V = [-5, -1, 2], VI = [-4, 0, 3], VII = [-2, 2, 5], IIIh = [3, 7, 10], Vm = [-5, -2, 2];
// Four chords that go round, for the dance half.
const LOOPS = [[I, VI, IIIh, VII], [I, VII, VI, VII], [VI, VII, I, I], [I, IV, VI, VII], [I, IIIh, VII, IV], [VI, IIIh, VII, I], [I, Vm, VI, VII], [VI, IV, I, VII], [IV, VI, I, VII], [I, VI, IV, Vm]];
// Halves of eight-bar phrases for the orchestra: openings at home, openings elsewhere, and endings that lead back.
const HOME = [[I, I, VI, VII], [I, VII, VI, VI], [I, IV, I, V], [I, III, VI, IV], [I, I, IV, VII], [I, VI, III, VII]], AWAY = [[IV, IV, I, I], [VI, VI, III, III], [VI, VII, III, I], [IV, VII, III, VI], [III, VII, IV, I]];
const ENDS = [[I, IV, VI, V], [IV, I, II, V], [VI, III, II, V], [III, VII, IV, V], [VI, IV, II, V]];
// Rhythms of one bar, as [sixteenth, length]: busy ones for the hook, and broad ones for the theme.
const QUICK = [[[0, 3], [3, 3], [6, 4], [10, 2], [12, 4]], [[0, 3], [3, 3], [6, 6], [12, 4]], [[0, 2], [4, 2], [6, 2], [8, 3], [11, 3], [14, 2]], [[0, 4], [6, 2], [8, 4], [14, 2]], [[2, 2], [4, 4], [8, 2], [10, 2], [12, 4]], [[0, 2], [2, 2], [4, 4], [8, 2], [10, 2], [12, 4]], [[0, 6], [6, 6], [12, 4]], [[0, 3], [3, 3], [8, 3], [11, 3]]];
const REST = [[[0, 6], [8, 8]], [[0, 3], [3, 11]], [[0, 12]], [[0, 4], [4, 10]]], BROAD = [[[0, 12], [12, 4]], [[0, 8], [8, 8]], [[0, 8], [8, 4], [12, 4]], [[0, 16]], [[0, 6], [6, 2], [8, 8]], [[4, 4], [8, 8]]];
const ARPS = [[0, 2, 4, 1, 3, 5, 2, 4, 0, 3, 1, 4, 2, 5, 3, 1], [0, 1, 2, 3, 4, 5, 4, 3, 2, 1, 0, 1, 2, 3, 4, 3], [0, 3, 2, 3, 1, 3, 2, 3, 0, 4, 2, 4, 1, 4, 2, 4], [5, 4, 2, 5, 4, 2, 5, 4, 2, 1, 5, 4, 2, 1, 4, 2], [0, 2, 1, 2, 3, 2, 1, 2, 0, 2, 1, 2, 4, 3, 2, 1], [3, 0, 4, 0, 5, 0, 4, 0, 3, 1, 4, 1, 5, 1, 4, 2]];
const STABS = [["x.....x...x.....", "x..x..x...x..x..", "x..x..x.x..x..x."], ["..x.....x.....x.", "..x..x..x..x..x.", "x.x..x.xx..x..x."], ["x.........x.....", "x.....x...x...x.", "x..x.x..x..x.x.."], ["x...............", "x..x......x..x..", "x..x..xx..x..xx."]];
// The bass keeps off the kick: while the fighting is moderate, and while it is heavy. A capital is an octave up.
const BASSES = [["..x...x...x...x.", ".xxx.xxX.xxx.xxX"], ["..xx..xx..xx..xx", ".xxx.xxx.xXx.xxX"], ["..x..xx...x..xx.", ".xXx.xXx.xXx.xXx"], ["..x...x...x..x.x", "..xX..xx..xX.xxX"]];
const HATS = ["..x...x...x...x.", "..x...x...x..xx.", "..x..xx...x...x.", "..x...xx..x...x."];
const TAIKOS = [["x...............", "x.......x.....x.", "x..x..x.x..x..x.", "x.xx..x.x.xx.xx."], ["x...............", "x.....x...x.....", "x..x..x...x.x...", "x.xx.xx.x.x.x.xx"], ["x.......x.......", "x...x.....x.....", "x.x...x.x.x...x.", "xx.xx.x.xx.xx.x."], ["x...............", "x..x........x...", "x..x....x..x.x..", "x..xx.x.x..xx.xx"]];
const TOMS = [["", "......o.......o.", "..o..o....o..o.o", ".o..oo.o.o..o.oo"], ["", "....o.......o...", ".o....o..o....oo", ".oo.o..o.oo.o.oo"], ["", "..o.......o.....", "...o.o.o...o.o.o", "..o.oo.o..o.oo.o"]];
const RUNS = [[0, 0, 1, 0, 2, 0, 1, 0, 0, 0, 1, 0, 2, 1, 0, 1], [0, 1, 2, 1, 0, 1, 2, 1, 0, 1, 2, 1, 0, 2, 1, 2], [0, 0, 0, 1, 0, 0, 2, 0, 0, 0, 0, 1, 0, 2, 1, 0], [0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0, 1, 2, 1, 2, 1]];
const KEYS = [0, -2, 3, -4, 1, -5, 2, -3], MINOR = [0, 2, 3, 5, 7, 8, 10];

const dice = seed => () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/** A tune over `chords`, one bar each, as [sixteenth, semitone, length]. Long notes and those on the beat belong to the chord; the others step along the scale. */
function tune(rnd, chords, bars, low, high, start) {
  const out = [], sharp = c => c.some(x => (x + 24) % 12 === 11), inKey = (x, c) => { const p = (x + 48) % 12; return sharp(c) ? p !== 10 && (MINOR.includes(p) || p === 11) : MINOR.includes(p); }, inChord = (x, c) => c.some(y => (x - y + 48) % 12 === 0);
  let at = start, first = [];   // the third bar takes up the first one's shape
  bars.forEach((cell, b) => {
    const chord = chords[b % chords.length], shape = [];
    cell.forEach(([s, long], i) => {
      const firm = long >= 4 || s % 8 === 0, ok = x => x >= low && x <= high && (firm ? inChord(x, chord) : inKey(x, chord)), echo = b === 2 && first[i] !== undefined;
      const want = echo ? at + first[i] : at + [-5, -4, -2, -2, 2, 2, 3, 5][Math.floor(rnd() * 8)] + (at > (low + high) / 2 + 2 ? -3 : at < (low + high) / 2 - 3 ? 2 : 0);
      let best = at, far = 99; for (let x = low; x <= high; x++) if (ok(x)) { const d = Math.abs(x - want) + (x === at ? 1.5 : 0); if (d < far) { far = d; best = x; } }
      shape.push(best - at); at = best; out.push([b * 16 + s, best, long]);
    });
    if (!b) first = shape;
  });
  return out;
}

/** Writes a piece. `past` holds the last few, so that the next one differs from them. */
export function compose(seed, past = []) {
  const rnd = dice(seed), pick = a => a[Math.floor(rnd() * a.length)], fresh = (all, what) => { const used = past.map(p => p[what]), left = all.filter(x => !used.includes(x)); return pick(left.length ? left : all); };
  const main = fresh(LOOPS, "main"), other = pick(LOOPS.filter(l => l !== main)), a = pick(QUICK), b = pick(QUICK), end = pick(REST), c = pick(QUICK.filter(q => q !== a)), low = 0, high = 15;
  const hooks = loop => [tune(rnd, loop, [a, b, a, end], low, high, 7), tune(rnd, loop, [c, a, c, pick(REST)], low, high, 10)];
  const forms = [[...pick(HOME), ...pick(ENDS)], [...pick(AWAY), ...pick(ENDS)], [...pick(HOME), ...pick(ENDS)]], slow = pick(BROAD), calm = pick(BROAD), close = [[0, 16]];
  const themes = forms.map(f => [f.slice(0, 4), f.slice(4)].map(half => tune(rnd, half, [slow, calm, slow, close], -5, 8, pick([0, 3, 7]))));
  return { seed, key: fresh(KEYS, "key"), pace: .95 + rnd() * .11, main, loops: [main, other], hooks: [hooks(main), hooks(other)], arps: [pick(ARPS), pick(ARPS)], stabs: fresh(STABS, "stabs"), bass: fresh(BASSES, "bass"), hats: pick(HATS), twin: rnd() < .5, forms, themes, taikos: fresh(TAIKOS, "taikos"), toms: pick(TOMS), run: pick(RUNS) };
}
