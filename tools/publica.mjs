// Uploads dist/ over FTP with TLS, using .env next to this folder. usage: node tools/publica.mjs [--proba] [--da]
//   --proba  only lists what would be sent      --da  publishes into a folder that already holds another site
// Only changed files are sent, and nothing on the server is ever deleted.
import fs from "node:fs"; import path from "node:path"; import { createHash } from "node:crypto"; import { Readable, Writable } from "node:stream"; import { fileURLToPath } from "node:url";
import ftp from "./basic-ftp/index.js";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), dist = path.join(root, "dist"), dry = process.argv.includes("--proba"), sure = process.argv.includes("--da");
const LIST = ".publicat.json";   // on the server: what was sent last time, by content
class Stop extends Error {}

function settings() {
  let raw; try { raw = fs.readFileSync(path.join(root, ".env"), "utf8"); } catch { throw new Stop("Lipsește fișierul .env. Copiază .env.example cu numele .env și completează-l."); }
  const env = {};
  for (const line of raw.replace(/^\uFEFF/, "").split(/\r?\n/)) {
    const m = /^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/.exec(line); if (!m) continue;
    const q = /^(["'])(.*)\1$/.exec(m[2]); env[m[1]] = q ? q[2] : m[2].replace(/\s+#.*$/, "");
  }
  const missing = ["FTP_SERVER", "FTP_USERNAME", "FTP_PASSWORD", "FTP_DIR"].filter(k => !env[k]);
  if (missing.length) throw new Stop(`Completează în .env: ${missing.join(", ")}.`);
  const dir = env.FTP_DIR.replaceAll("\\", "/").replace(/\/+$/, "") || "/"; if (dir.split("/").includes("..")) throw new Stop("FTP_DIR nu poate conține „..”.");
  const [host, port] = env.FTP_SERVER.replace(/^ftps?:\/\//, "").replace(/\/.*$/, "").split(":");
  return { host, port: +port || 21, user: env.FTP_USERNAME, password: env.FTP_PASSWORD, dir, insecure: env.FTP_INSECURE === "1" };
}

/** Pictures and fonts first, then code, then the list of maps, the page itself last: a new map shows up only once its pictures are there. */
const rank = n => /^(harti|art|decor|fonts)\//.test(n) ? 0 : n === "index.html" ? 3 : n.startsWith("date/") ? 2 : 1;
/** Every file of the game with a fingerprint, in the order they are sent. */
function files() {
  if (!fs.existsSync(path.join(dist, "index.html"))) throw new Stop("Nu găsesc dist/index.html.");
  const all = fs.readdirSync(dist, { recursive: true, withFileTypes: true }).filter(e => e.isFile()).map(e => path.relative(dist, path.join(e.parentPath ?? e.path, e.name)).replaceAll(path.sep, "/")).filter(n => n !== "joc.html");   // an old local note
  return all.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b)).map(name => { const b = fs.readFileSync(path.join(dist, name)); return { name, size: b.length, hash: createHash("sha256").update(b).digest("hex").slice(0, 24) }; });
}

const mb = n => (n / 1048576).toFixed(1).replace(".", ",") + " MB";
async function main() {
  const s = settings(), list = files(), c = new ftp.Client(60000);
  try {
    console.log(`Mă conectez la ${s.host}...`);
    await c.access({ host: s.host, port: s.port, user: s.user, password: s.password, secure: true, secureOptions: { servername: s.host, rejectUnauthorized: !s.insecure } });
    const home = await c.pwd(), at = s.dir.startsWith("/") ? s.dir : path.posix.join(home, s.dir);
    let there = [], exists = true; try { await c.cd(at); there = (await c.list()).map(f => f.name); } catch (e) { if (e.code !== 550) throw e; exists = false; }
    let sent = null;
    if (exists) { const parts = []; try { await c.downloadTo(new Writable({ write(b, _, ok) { parts.push(b); ok(); } }), LIST); sent = JSON.parse(Buffer.concat(parts)); } catch (e) { if (e.code !== 550 && !(e instanceof SyntaxError)) throw e; } }
    if (!sent && there.some(n => /^(index\.(html?|php)|\.htaccess|wp-config\.php|public_html)$/i.test(n)) && !sure) throw new Stop(there.includes("public_html") ? `„${at}” e folderul principal al contului, nu al site-ului. Pune FTP_DIR=public_html/joc în .env.` : `În „${at}” există deja un site, iar jocul i-ar înlocui prima pagină. Alege alt folder la FTP_DIR, sau rulează: publica.cmd --da`);
    const todo = list.filter(f => sent?.[f.name] !== f.hash || (f.name === "index.html" && !there.includes(f.name))), total = todo.reduce((n, f) => n + f.size, 0);
    if (!todo.length) return console.log("Serverul are deja ultima versiune.");
    console.log(`${dry ? "Aș trimite" : "Trimit"} ${todo.length} din ${list.length} fișiere, ${mb(total)}, în ${at}`);
    if (dry) return todo.forEach(f => console.log("  " + f.name));
    const done = { ...(sent ?? {}) }, save = () => c.uploadFrom(Readable.from([Buffer.from(JSON.stringify(done))]), path.posix.join(at, LIST));
    let n = 0, i = 0, made = new Set();
    try {
      for (const f of todo) {
        const dir = path.posix.join(at, path.posix.dirname(f.name)); if (!made.has(dir)) { await c.ensureDir(dir); made.add(dir); }
        await c.uploadFrom(path.join(dist, f.name), path.posix.join(at, f.name)); done[f.name] = f.hash; n += f.size;
        console.log(`  ${String(Math.round(n / total * 100)).padStart(3)}%  ${f.name}`);
        if (++i % 20 === 0) await save();   // a broken connection continues from here next time
      }
    } finally { if (!c.closed) await save(); }
    console.log("\nGata. Jocul e publicat.");
  } finally { c.close(); }
}
main().catch(e => {
  const m = String(e.message ?? e);
  console.error("\n" + (e instanceof Stop ? m : e.code === 530 ? "Serverul nu acceptă utilizatorul sau parola din .env. La conturile FTP din cPanel utilizatorul are forma nume@domeniu." : /CERT|certificate|altname|self.signed/i.test(e.code + m) ? `Certificatul serverului nu e valid pentru numele acesta (${m}). Verifică FTP_SERVER sau pune FTP_INSECURE=1 în .env.` : e.code === "ENOTFOUND" ? "Nu găsesc serverul. Verifică FTP_SERVER." : `Publicarea s-a oprit: ${m}\nPornește din nou publica.cmd și continuă cu ce a rămas.`));
  process.exit(1);
});
