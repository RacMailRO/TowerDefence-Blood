// Checks the composer on many pieces: that tunes stay in key and rest on the chords, and that neighbours in a row differ.
// usage: node tools/piese.mjs [how many]
import { compose } from "../web/piese.js";
const N = +(process.argv[2] ?? 2000), mod = x => (x % 12 + 12) % 12; let notes = 0, off = 0, long = 0, home = 0, wide = 0, leaps = 0, same = 0, bad = 0; const past = [], seen = new Set();
for (let i = 0; i < N; i++) {
  const p = compose(i * 7919 + 13, past), chordsOf = [...p.loops.map((l, k) => p.hooks[k].map(h => [h, l])), ...p.forms.map((f, k) => p.themes[k].map((h, j) => [h, f.slice(j * 4, j * 4 + 4)]))].flat();
  for (const [tune, chords] of chordsOf) tune.forEach(([s, x, len], k) => {
    const c = chords[s >> 4], major = c.some(y => mod(y) === 11); notes++;
    if (![0, 2, 3, 5, 7, 8, major ? 11 : 10].includes(mod(x))) off++;
    if (len >= 4 || s % 8 === 0) { long++; if (c.some(y => mod(y - x) === 0)) home++; }
    if (x < -5 || x > 15) wide++; if (k && Math.abs(x - tune[k - 1][1]) > 9) leaps++;
    if (k && s < tune[k - 1][0] + 1) bad++;
  });
  if (past.some(q => q.main === p.main || q.key === p.key || q.bass === p.bass && past.length < 4)) same++;
  for (const x of p.bass) if (x.length !== 16 || x[0] !== ".") bad++;
  for (const x of [...p.stabs, ...p.taikos, ...p.toms.slice(1), p.hats]) if (x.length !== 16) bad++;
  seen.add(JSON.stringify([p.hooks, p.themes])); past.unshift(p); past.length = Math.min(past.length, 3);
}
const again = JSON.stringify(compose(5)) === JSON.stringify(compose(5));
console.log(`${N} pieces, ${seen.size} different, ${notes} notes: ${off} out of key, ${(home / long * 100).toFixed(1)}% of the long ones on the chord, ${wide} out of range, ${(leaps / notes * 100).toFixed(1)}% big leaps, ${bad} broken patterns, ${same} like one of the last three; same seed, same piece: ${again}`);
if (off || wide || bad || home < long || seen.size < N * .99 || !again) process.exit(1);
