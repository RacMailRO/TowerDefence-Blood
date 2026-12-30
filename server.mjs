// Serves dist/ to this computer only and opens the game in the browser. usage: node server.mjs [port] [--no-open] [--telefon]
// With --telefon the other devices on the same network can open it too.
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { spawn } from "node:child_process"; import { fileURLToPath } from "node:url"; import os from "node:os";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "dist"), args = process.argv.slice(2), first = +args.find(a => /^\d+$/.test(a)) || 4173;
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".wasm": "application/wasm", ".webp": "image/webp", ".png": "image/png", ".webmanifest": "application/manifest+json; charset=utf-8", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8" };
const server = http.createServer((req, res) => {
  const end = (code, head = {}, body) => { res.writeHead(code, head); res.end(body); };
  let name; try { name = decodeURIComponent(new URL(req.url, "http://x").pathname); } catch { return end(400); }
  if (req.method !== "GET" && req.method !== "HEAD") return end(405, { Allow: "GET, HEAD" });
  const file = path.join(root, name.endsWith("/") ? name + "index.html" : name);
  if (!file.startsWith(root + path.sep)) return end(403);
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return end(404, { "Content-Type": "text/plain; charset=utf-8" }, "Nu există: " + name);
    const tag = `"${st.size}-${Math.round(st.mtimeMs)}"`, head = { "Content-Type": TYPES[path.extname(file)] ?? "application/octet-stream", "Cache-Control": "no-cache", ETag: tag };   // a rebuilt file shows at once, an unchanged one is not sent again
    if (req.headers["if-none-match"] === tag) return end(304, head);
    if (req.method === "HEAD") return end(200, { ...head, "Content-Length": st.size });
    const s = fs.createReadStream(file); s.on("error", () => res.destroy()); res.writeHead(200, { ...head, "Content-Length": st.size }); s.pipe(res);
  });
});
function open(url) {
  const [cmd, a] = process.platform === "win32" ? ["cmd", ["/c", "start", "", url]] : process.platform === "darwin" ? ["open", [url]] : ["xdg-open", [url]];
  spawn(cmd, a, { stdio: "ignore", detached: true }).on("error", () => {}).unref();
}
let port = first; const shared = args.includes("--telefon"), host = shared ? "0.0.0.0" : "127.0.0.1";
const around = () => Object.values(os.networkInterfaces()).flat().filter(i => i.family === "IPv4" && !i.internal && !i.address.startsWith("169.254.")).map(i => `http://${i.address}:${port}/`);
server.on("error", e => { if (e.code === "EADDRINUSE" && port < first + 10) server.listen(++port, host); else { console.error("Serverul nu a pornit:", e.message); process.exit(1); } });
server.on("listening", () => { const url = `http://localhost:${port}/`; console.log(`Jocul rulează la ${url}\nÎnchide fereastra asta ca să oprești serverul.${shared ? `\n\nPe telefon, în aceeași rețea Wi-Fi, deschide:\n  ${around().join("\n  ")}\nDacă Windows întreabă, permite accesul în rețelele private.` : ""}`); if (!args.includes("--no-open")) open(url); });
server.listen(port, host);
