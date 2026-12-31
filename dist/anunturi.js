// The messages at the side of the picture: short ones for a few seconds, and one card for the wave that is coming.
const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const SHAPES = {
  sol: ["Pe sol", "M5 7h11v3l4 1v5h-2.2a2.8 2.8 0 0 1-5.6 0H9.8a2.8 2.8 0 0 1-5.6 0H2v-6h3zM7 14.6a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8zM15 14.6a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8z"],
  aer: ["Pe sus", "M13.5 3.5V9l8 5v2l-8-2.5V19l2.5 1.8V22l-4-1-4 1v-1.2L10.5 19v-5.5l-8 2.5v-2l8-5V3.5a1.5 1.5 0 0 1 3 0z"],
  apa: ["Pe apă", "M11 3h2v3h4v5l3.5 1.5L18.5 18c-1 0-1.8-.6-2.2-1-.8.8-1.6 1-2.2 1s-1.4-.3-2.1-1c-.7.7-1.5 1-2.1 1s-1.4-.2-2.2-1c-.4.4-1.2 1-2.2 1l-2-5.5L7 11V6h4z"],
  boss: ["Boss", "M12 2a8 8 0 0 0-8 8c0 3 1.5 5 3.5 6v4h9v-4c2-1 3.5-3 3.5-6a8 8 0 0 0-8-8zM9 9a1.9 1.9 0 1 1 0 3.8A1.9 1.9 0 0 1 9 9zm6 0a1.9 1.9 0 1 1 0 3.8A1.9 1.9 0 0 1 15 9z"],
};
/** `most` gives how many short messages fit at once. */
export function createNotes(root, most) {
  const short = make("div", { className: "short" }), wave = make("div", { className: "wave", hidden: true }); root.append(wave, short); let timer = 0;
  const drop = el => { clearTimeout(el.timer); el.remove(); }, keep = (el, ms) => { clearTimeout(el.timer); el.timer = setTimeout(() => drop(el), ms); };
  return {
    say(text, ms = 2600) {
      const old = [...short.children].find(e => e.textContent === text); if (old) return keep(old, ms);
      const el = make("p", { textContent: text }); short.append(el); keep(el, ms); while (short.children.length > most()) drop(short.firstChild);
    },
    /** What comes with the next wave: `kinds` out of sol, aer, apa and boss, `lines` of advice. Without arguments the card goes away. */
    wave(title, kinds = [], lines = [], ms = 12000) {
      clearTimeout(timer); wave.hidden = !title; if (!title) return;
      wave.replaceChildren(make("b", { textContent: title }), make("div", { className: "kinds" }, ...kinds.map(k => { const s = make("span", { className: k }); s.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${SHAPES[k][1]}"/></svg>`; s.append(SHAPES[k][0]); return s; })), ...lines.map(t => make("p", { textContent: t })));
      timer = setTimeout(() => { wave.hidden = true; }, ms);
    },
    clear() { [...short.children].forEach(drop); this.wave(); },
  };
}
