// Raises the version and writes what changed at the top of CHANGELOG.md. One run for each commit that reaches main.
// usage: node tools/versiune.mjs repara|nou|mare "Ce s-a schimbat" ["Altceva" ...]
//        node tools/versiune.mjs --verifica <versiunea veche>    fails if the version did not go up or has no changelog entry
import fs from "node:fs";
const root = new URL("../", import.meta.url), file = f => new URL(f, root), [kind, ...rest] = process.argv.slice(2);
const now = fs.readFileSync(file("VERSIUNE"), "utf8").trim(), log = fs.readFileSync(file("CHANGELOG.md"), "utf8"), parts = v => v.trim().split(".").map(Number), stop = why => { console.error(why); process.exit(1); };
if (kind === "--verifica") {
  const [a, b] = [parts(rest[0] ?? "0.0.0"), parts(now)], k = a.findIndex((n, i) => n !== b[i]);
  if (k < 0 || !(b[k] > a[k])) stop(`Versiunea trebuie să crească: era ${rest[0]}, este ${now}. Rulează node tools/versiune.mjs`);
  if (log.match(/^## (\S+)/m)?.[1] !== now) stop(`CHANGELOG.md nu începe cu versiunea ${now}.`);
  console.log(`Versiunea ${now} este trecută în CHANGELOG.md.`);
} else {
  const at = ["mare", "nou", "repara"].indexOf(kind); if (at < 0 || !rest.length) stop('Folosire: node tools/versiune.mjs repara|nou|mare "Ce s-a schimbat"');
  const v = parts(now).map((n, i) => i < at ? n : i === at ? n + 1 : 0).join("."), day = new Date().toLocaleDateString("sv", { timeZone: "Europe/Bucharest" }), first = log.search(/^## /m);
  fs.writeFileSync(file("VERSIUNE"), v + "\n"); fs.writeFileSync(file("CHANGELOG.md"), `${log.slice(0, first)}## ${v} (${day})\n\n${rest.map(t => `- ${t}`).join("\n")}\n\n${log.slice(first)}`);
  console.log(`${now} -> ${v}`);
}
