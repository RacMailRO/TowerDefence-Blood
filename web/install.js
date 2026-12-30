// Offers to put the game on the phone's home screen, where it opens without the browser around it.
// Chrome, Edge, Samsung Internet and Opera hand the page an install question to show; Safari only has a menu, so there we say where it is.
const $ = id => document.getElementById(id), KEY = "td-instalare";
export const installed = () => navigator.standalone === true || ["fullscreen", "standalone"].some(m => matchMedia(`(display-mode: ${m})`).matches && !document.fullscreenElement);
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
let question = null, waiting = null;   // the browser can ask before the page is ready, so listen from the start
addEventListener("beforeinstallprompt", e => { e.preventDefault(); question = e; waiting?.(); });
addEventListener("appinstalled", () => { question = null; $("install").hidden = true; if ($("offer").open) $("offer").close(); });
if ("serviceWorker" in navigator && !/^(localhost|127\.)/.test(location.hostname)) navigator.serviceWorker.register("sw.js").catch(err => console.warn(err));   // works offline after the first visit

function show() {
  const steps = question ? [] : ["Apasă butonul de partajare al browserului (pătratul cu săgeată în sus).", "Alege „Adaugă la ecranul principal”.", "Pornește jocul din iconița nouă."];
  $("offer-steps").replaceChildren(...steps.map(t => { const li = document.createElement("li"); li.textContent = t; return li; })); $("offer-steps").hidden = !steps.length;
  $("offer-yes").hidden = !question; $("offer-no").textContent = question ? "Joacă în browser" : "Am înțeles"; $("offer").showModal();
}
export function offerInstall() {
  if (installed()) return;
  $("install").onclick = show; $("offer-no").onclick = () => $("offer").close();
  $("offer-yes").onclick = async () => { const q = question; question = null; $("offer").close(); $("install").hidden = true; if (q) { q.prompt(); await q.userChoice; } };
  const ready = () => {
    $("install").hidden = false; let seen = false; try { seen = !!localStorage.getItem(KEY); localStorage.setItem(KEY, "1"); } catch { /* asks every time */ }
    if (!seen && $("menu").open && !$("offer").open) show();   // once, and never over a match
  };
  if (question || ios) ready(); else waiting = ready;
}
