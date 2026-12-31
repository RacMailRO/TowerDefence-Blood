// The statistics panel: how fast the game runs, how much it works and what is on the map, with the last minute as two lines.
// A browser never tells a page how busy the whole processor is, so "Procesor" is the share of time the game's own thread spends working.
const SPAN = 60, make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
import { num } from "./numere.js";
const f = (n, d = 0) => num(n, d, true), MB = 1048576;

/** One line over the last minute. `lines` are the values worth a grid line, with their labels. */
function chart(title, ink, { lines, floor, unit, digits }) {
  const value = make("b"), when = make("span", { textContent: "acum" }), canvas = make("canvas", { width: 360, height: 66 }), pen = canvas.getContext("2d"); let at = -1;
  canvas.setAttribute("role", "img");
  const el = make("figure", {}, make("figcaption", {}, make("span", { textContent: title }), when, value), canvas);
  return {
    el, move(x) { at = x < 0 ? -1 : Math.max(0, Math.min(SPAN - 1, Math.round((1 - x) * (SPAN - 1)))); },
    draw(all) {   // `all` runs from the oldest second to the newest
      const w = canvas.width, h = canvas.height, top = Math.max(floor, ...all) * 1.4, X = i => w - 5 - i * (w - 10) / (SPAN - 1), Y = v => h - 3 - v / top * (h - 8), n = all.length, k = Math.min(at, n - 1);
      pen.clearRect(0, 0, w, h); pen.font = '600 20px "Saira Condensed", sans-serif'; pen.textBaseline = "bottom";
      for (const [v, name] of lines) { if (v > top) continue; pen.fillStyle = "#e2d3a82e"; pen.fillRect(0, Y(v), w, 1.5); pen.fillStyle = "#b9b083"; pen.fillText(name, 4, Y(v) - 1); }
      if (!n) return;
      pen.beginPath(); all.forEach((v, i) => pen.lineTo(X(n - 1 - i), Y(v))); pen.lineJoin = "round"; pen.lineWidth = 3; pen.strokeStyle = ink; pen.stroke();
      const shown = all[n - 1 - Math.max(k, 0)]; pen.beginPath(); pen.arc(X(Math.max(k, 0)), Y(shown), 5, 0, 7); pen.fillStyle = ink; pen.fill();
      if (k > 0) { pen.fillStyle = "#e2d3a880"; pen.fillRect(X(k) - 1, 0, 2, h); }
      value.textContent = `${f(shown, digits)}${unit}`; when.textContent = k > 0 ? `acum ${k} s` : "acum";
      canvas.setAttribute("aria-label", `${title}, ultimul minut: între ${f(Math.min(...all), digits)} și ${f(Math.max(...all), digits)}${unit}`);
    },
  };
}

/** `look()` gives what only the page knows: counts from the match, draw calls, picture size and the game's own memory. */
export function createStats(root, look) {
  const fps = chart("Cadre pe secundă", "#52c7ff", { lines: [[30, "30"], [60, "60"], [120, "120"]], floor: 60, unit: "", digits: 0 }), work = chart("Lucru pe cadru", "#f3a53a", { lines: [[2, "2 ms"], [8, "8 ms"], [16.7, "limita pentru 60 de cadre"]], floor: 3, unit: " ms", digits: 1 });
  let list = make("dl"); const main = list, more = make("dl"), rest = make("details", {}, make("summary", { textContent: "Detalii" }), more), cells = {}, charts = [[fps, "fps"], [work, "work"]], past = [];
  const cell = (id, name, title = "") => { cells[id] = make("dd"); list.append(make("dt", { textContent: name, title }), cells[id]); };
  cell("cpu", "Procesor", "Cât din timp lucrează jocul. Browserul nu spune cât de ocupat e tot procesorul."); cell("worst", "Cel mai lent cadru"); cell("ram", "Memorie", "Memoria motorului de joc și, în Chrome și Edge, cea a paginii.");
  cell("things", "Obiecte desenate"); list = more; cell("split", "Logică și desen"); cell("foes", "Inamici și turele"); cell("shots", "Proiectile"); cell("bits", "Particule și efecte"); cell("calls", "Apeluri de desenare"); cell("page", "Elemente în pagină"); cell("size", "Rezoluție"); cell("beat", "Ecranul poate", "Cât de des se reîmprospătează ecranul, măsurat în meniu, când nu se desenează nimic.");
  root.append(fps.el, work.el, main, rest);
  for (const [c] of charts) { const cv = c.el.querySelector("canvas"); cv.onpointermove = e => { const r = cv.getBoundingClientRect(); for (const [o] of charts) o.move((e.clientX - r.left) / r.width); paint(); }; cv.onpointerleave = () => { for (const [o] of charts) o.move(-1); paint(); }; }
  const paint = () => { for (const [c, key] of charts) c.draw(past.map(p => p[key])); };
  let since = 0, last = 0, frames = 0, logic = 0, draw = 0, worst = 0;
  const clear = now => { since = last = now; frames = logic = draw = worst = 0; };
  document.addEventListener("visibilitychange", () => { since = 0; });
  return {
    get open() { return !root.hidden; },
    toggle() { root.hidden = !root.hidden; if (!root.hidden) paint(); return !root.hidden; },
    /** Called at the end of every frame, open or not, so the line is there from the start: when it began, and how long its two halves took (ms). */
    frame(now, step, rest) {
      if (!since) return clear(now);
      frames++; logic += step; draw += rest; worst = Math.max(worst, now - last); last = now; const time = now - since; if (time < 1000) return;
      const s = { fps: frames * 1000 / time, work: (logic + draw) / frames }; past.push(s); if (past.length > SPAN) past.shift();
      if (!root.hidden) {
        const o = look(), heap = performance.memory?.usedJSHeapSize, set = (id, v) => { if (cells[id].textContent !== v) cells[id].textContent = v; };
        set("cpu", `${f((logic + draw) / time * 100, 1)}%`); set("split", `${f(logic / frames, 1)} și ${f(draw / frames, 1)} ms`); set("worst", `${f(worst)} ms`); set("ram", heap ? `joc ${f(o.memory / MB)}, pagină ${f(heap / MB)} MB` : `joc ${f(o.memory / MB)} MB`);
        set("things", f(o.sprites)); set("foes", `${f(o.enemies)} și ${f(o.towers)}`); set("shots", f(o.shells)); set("bits", `${f(o.particles)} și ${f(o.effects)}`); set("calls", f(o.calls)); set("page", f(document.getElementsByTagName("*").length)); set("size", `${o.width} x ${o.height}`); set("beat", `${f(o.beat)} de cadre pe secundă`); paint();
      }
      clear(now);
    },
  };
}
