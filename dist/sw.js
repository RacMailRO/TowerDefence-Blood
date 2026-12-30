// Always asks the server first, so a new version shows at once; without a connection it answers with the last copy.
const STORE = "td-blood";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url); if (e.request.method !== "GET" || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const store = await caches.open(STORE);
    try { const r = await fetch(e.request); if (r.status === 200) e.waitUntil(store.put(url.pathname, r.clone()).catch(() => {})); return r; }   // a full phone still plays
    catch (err) { const old = await store.match(url.pathname); if (old) return old; throw err; }
  })());
});
