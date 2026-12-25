// Il disegno della schermata di caricamento (Caricamento.astro): traduce la quota in luci accese e fa rispondere il plancton al
// puntatore. Stati, blocco dello scroll e tempi sono di <skene-caricamento> (skene-elements); il movimento è tutto CSS.
import { definisciCaricamento } from "skene-elements/caricamento";

/** Quanti anelli accesi: mai zero (segno di vita), tutti solo a quota 1. */
export const accesi = (quota, n) => Math.min(n, Math.max(1, Math.floor(quota * n + 1e-6)));

export function collegaCaricamento(doc = document, win = window, definisci = definisciCaricamento) {
  const ui = doc.querySelector("skene-caricamento");
  if (!ui) return;
  const anelli = [...ui.querySelectorAll(".anello")];
  let luci = 0;

  // --dopo (ms) scagliona le transizioni: una quota che arriva a salti diventa una luce che corre
  ui.addEventListener("skene-quota", ({ detail: { quota, ritorno } }) => {
    // chi torna nella stessa visita ritrova la colonia già sveglia per due terzi
    const n = accesi(ritorno ? 0.66 + quota * 0.34 : quota, anelli.length);
    for (let i = luci; i < n; i++) {
      anelli[i].style.setProperty("--dopo", String(Math.round((i - luci) * Math.min(90, 900 / (n - luci)))));
      anelli[i].setAttribute("data-acceso", "");
    }
    luci = n;
    for (let i = n; i < Math.min(n + 6, anelli.length); i++) {
      anelli[i].style.setProperty("--dopo", String((i - n) * 1300));
      anelli[i].setAttribute("data-scalda", "");
    }
  });

  // il puntatore accende il plancton e sposta appena lo sguardo
  const scintille = [...ui.querySelectorAll(".scintille i")];
  let ultima = null, giro = 0;
  const muovi = (e) => {
    const { clientX: x, clientY: y } = e;
    if (ultima && Math.hypot(x - ultima.x, y - ultima.y) < 26) return;
    const [dx, dy] = ultima ? [x - ultima.x, y - ultima.y] : [0, 0];
    ultima = { x, y };
    ui.style.setProperty("--sguardo-y", `${((x / win.innerWidth - 0.5) * 16).toFixed(1)}deg`);
    ui.style.setProperty("--sguardo-x", `${((0.5 - y / win.innerHeight) * 12).toFixed(1)}deg`);
    const s = scintille[giro++ % scintille.length];
    const [a, b] = [x + (Math.random() - 0.5) * 22, y + (Math.random() - 0.5) * 22];
    s.animate([
      { opacity: 0, transform: `translate(${a}px, ${b}px) scale(0.4)` },
      { opacity: 1, transform: `translate(${a + dx * 0.15}px, ${b + dy * 0.15}px) scale(1.3)`, offset: 0.15 },
      { opacity: 0, transform: `translate(${a + dx * 0.5}px, ${b + dy * 0.5 - 14}px) scale(0.6)` },
    ], { duration: 1500, easing: "ease-out" });
  };
  ui.addEventListener("skene-velo", ({ detail: { stato } }) => {
    if (stato === "chiuso") win.addEventListener("pointermove", muovi, { passive: true });
    if (stato === "tolto") win.removeEventListener("pointermove", muovi);
  });
  definisci(); // dopo gli ascolti: la schermata parte appena l'elemento è definito
}
