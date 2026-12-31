// Compiles the game and fills dist/ with what server.mjs serves. The pictures come from art/pack.py.
import fs from "node:fs"; import { execFileSync } from "node:child_process"; import { arsenal, levelJson } from "./level.mjs";
const root = new URL("../", import.meta.url).pathname, out = root + "dist/", read = f => JSON.parse(fs.readFileSync(root + f));
fs.mkdirSync(out + "date", { recursive: true });
if (!process.argv.includes("--web-only")) execFileSync("blood", ["build", "td.root", "--emit", "cdylib", "--target", "wasm32-unknown-unknown", "-o", "../dist/td.wasm"], { cwd: root + "game", stdio: "inherit" });
fs.cpSync(root + "web", out, { recursive: true });
const maps = fs.readdirSync(root + "levels").filter(f => /^harta\d+\.json$/.test(f)).map(f => f.slice(0, -5)).sort((a, b) => read(`levels/${a}.json`).order - read(`levels/${b}.json`).order);
const list = maps.map(id => { const l = read(`levels/${id}.json`); fs.writeFileSync(`${out}date/${id}.json`, JSON.stringify(levelJson(id))); return { id, name: l.name, about: l.about, waves: l.waves.length, set: l.open ? "deschis" : "drum", weather: l.weather ?? "", ...(l.drawn && { drawn: l.drawn }) }; });
const news = fs.readFileSync(root + "CHANGELOG.md", "utf8").split(/^## /m).slice(1).map(v => { const [, version, date] = v.match(/^(\S+) \((\S+)\)/); return { version, date, changes: [...v.matchAll(/^- (.+)$/gm)].map(m => m[1]) }; });
fs.writeFileSync(out + "date/noutati.json", JSON.stringify(news));   // what the menu shows when the version is pressed
const b = read("levels/balans.json"); fs.writeFileSync(out + "date/joc.json", JSON.stringify({ version: fs.readFileSync(root + "VERSIUNE", "utf8").trim(), maps: list, armor: b.armor_growth, towers: arsenal(b), enemies: b.enemies, notes: read("levels/note.json"), atlas: read("dist/art/atlas.json") }));
console.log("dist/", list.map(l => l.name).join(", "));
