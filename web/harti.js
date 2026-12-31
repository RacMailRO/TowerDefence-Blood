// The maps the player made, kept in this browser, and the files they can be sent as.
import { STEPS } from "./valuri.js";
const KEY = "td-hartile-mele";
export const THEMES = { sat: "Câmpie", toamna: "Toamnă", iarna: "Iarnă", coasta: "Litoral", desert: "Deșert", jungla: "Junglă", vulcan: "Vulcan", uzina: "Zonă industrială" };
export const SIZES = { mica: ["Mică", 1920, 1080], medie: ["Medie", 2560, 1440], mare: ["Mare", 3200, 1800] };
export const SKIES = { iarna: "snow", desert: "dust", toamna: "leaves", vulcan: "ash" }, STORMS = { "": "Senin", ceata: "Ceață", ploaie: "Ploaie", nisip: "Furtună de nisip", viscol: "Viscol", cenusa: "Ploaie de cenușă" };
export const newId = () => "eu-" + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
export const blank = () => ({ id: newId(), name: "Harta mea", theme: "sat", w: 2560, h: 1440, open: false, hard: 1, count: 15, seed: Math.floor(Math.random() * 1e6), own: false, main: [], side: [], air: [], sea: [], lakes: [], props: [], waves: [], storms: {} });
const num = (v, a, b, d) => { v = +v; return Number.isFinite(v) ? Math.min(Math.max(v, a), b) : d; }, list = (v, most) => Array.isArray(v) ? v.slice(0, most) : [], pt = p => [Math.round(num(p?.[0], -400, 4000, 0)), Math.round(num(p?.[1], -400, 4000, 0))];
/** Whatever comes from a file or from storage, brought into shape; null when it isn't a map. */
export function tidy(p) {
  if (!p || typeof p !== "object" || !Array.isArray(p.main)) return null; const b = blank(), size = Object.values(SIZES).find(s => s[1] === +p.w) ?? SIZES.medie, way = r => ({ pts: list(r?.pts, 40).map(pt), wave: Math.round(num(r?.wave, 1, 40, 1)) });
  return { ...b, id: /^eu-[a-z0-9]{1,20}$/.test(p.id) ? p.id : b.id, name: String(p.name ?? b.name).slice(0, 40).trim() || b.name, theme: Object.hasOwn(THEMES, p.theme) ? p.theme : b.theme, w: size[1], h: size[2], open: !!p.open, own: !!p.own, hard: Math.round(num(p.hard, 0, STEPS.length - 1, 1)), count: Math.round(num(p.count, 5, 30, 15)), seed: Math.round(num(p.seed, 0, 1e6, 1)),
    main: list(p.main, 40).map(pt), side: list(p.side, 4).map(r => ({ ...way(r), join: pt(r?.join) })).filter(r => r.pts.length), air: list(p.air, 4).map(way).filter(r => r.pts.length), sea: list(p.sea, 3).map(way).filter(r => r.pts.length > 1),
    lakes: list(p.lakes, 1500).map(l => [...pt(l), Math.round(num(l?.[2], 20, 260, 80))]), props: list(p.props, 900).map(q => ({ p: String(q?.p ?? "").slice(0, 20), x: pt([q?.x, 0])[0], y: pt([0, q?.y])[1] })),
    waves: list(p.waves, 30).map(w => list(w, 6).map(g => [Math.round(num(g?.[0], 0, 22, 0)), Math.round(num(g?.[1], 1, 300, 1)), num(g?.[2], .08, 20, 1), num(g?.[3], 0, 60, 0)])).filter(w => w.length), storms: Object.fromEntries(Object.entries(p.storms ?? {}).filter(([n, s]) => +n > 0 && +n < 31 && s && Object.hasOwn(STORMS, s))),
    thumb: typeof p.thumb === "string" && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]{0,200000}$/.test(p.thumb) ? p.thumb : "" };
}
export function mine() { try { return list(JSON.parse(localStorage.getItem(KEY)), 200).map(tidy).filter(Boolean); } catch { return []; } }
/** False when the browser has no room left. */
export function store(all) { try { localStorage.setItem(KEY, JSON.stringify(all)); return true; } catch { return false; } }
/** What is still missing before it can be played, or "". */
export const lacks = p => p.main.length < 2 ? "Desenează întâi drumul principal, de unde vin inamicii până la bază." : !p.waves.length ? "Harta nu are valuri." : "";
export function download(p) { const a = document.createElement("a"), url = URL.createObjectURL(new Blob([JSON.stringify({ joc: "Tower defence în Blood", ...p })], { type: "application/json" })); a.href = url; a.download = `${p.name.normalize("NFD").replace(/[^\w ]/g, "").trim().replace(/ +/g, "-").toLowerCase() || "harta"}.harta.json`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000); }
