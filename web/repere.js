// The match as it stood before each wave, so a lost one can be taken up again from any of them.
// Kept in IndexedDB because a long match doesn't fit in localStorage; only the match under way is there.
const ask = f => new Promise((ok, no) => { const r = indexedDB.open("td", 1); r.onupgradeneeded = () => r.result.createObjectStore("repere"); r.onerror = () => no(r.error); r.onsuccess = () => { const db = r.result, t = db.transaction("repere", "readwrite"), q = f(t.objectStore("repere")); t.oncomplete = () => { db.close(); ok(q.result); }; t.onerror = t.onabort = () => { db.close(); no(t.error); }; }; });
export const marks = {
  id: "", at: new Map(),
  begin() { this.id = Math.random().toString(36).slice(2); this.at = new Map(); },
  put(wave, data) { this.at.set(wave, data); ask(s => s.put({ id: this.id, at: this.at }, "acum")).catch(() => { /* they last as long as the page */ }); },
  /** Goes on with the marks of a match kept from an earlier visit. */
  async find(id) { this.begin(); if (!id) return; this.id = id; try { const k = await ask(s => s.get("acum")); if (k?.id === id && this.id === id) this.at = new Map([...k.at, ...this.at]); } catch { /* only the waves still to come */ } },
  /** Taken up again from `wave`: what came later no longer happened. */
  cut(wave) { for (const n of [...this.at.keys()]) if (n > wave) this.at.delete(n); },
};
