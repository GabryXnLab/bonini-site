import { posti } from "../src/scena/sagola.mjs";

// Pagina finta per i test delle tappe: i riquadri dei comandi come li misura il browser (barra, sagola con l'area corrente,
// metri), così le etichette si provano contro `comune/ostacoli.mjs` senza DOM.
const AREE = ["prodotti", "insight", "infrastruttura", "cv", "contatti"], QUOTE = [0.25, 0.5, 0.735, 0.9, 1];

/** Elementi che `creaOstacoli` leggerebbe a quella vista sul telefono, con quell'area corrente (styles/vetrina.css). */
export function comandi([W, H], corrente = "infrastruttura") {
  const coricato = H <= 480, cx = W - 26, cima = coricato ? 62 : 83, alta = H - cima - (coricato ? 29 : 117);
  const el = (x, y, w, h, extra = {}) => ({ matches: () => false, hasAttribute: () => false, getBoundingClientRect: () => ({ left: x, top: y, width: w, height: h }), ...extra });
  const voci = posti(QUOTE, alta).map((q, i) => {
    const y = cima + q * alta, organismo = el(cx - 13, y - 13, 26, 26), nome = AREE[i] === "infrastruttura" ? 118 : 80;
    return el(cx - 22 - nome, y - 22, 44 + nome, 44, { matches: (s) => s === ".sagola a", hasAttribute: () => AREE[i] === corrente, querySelector: () => organismo });
  });
  return [el(20, coricato ? 14 : 20, 124, 26), el(coricato ? W - 230 : 160, coricato ? 5 : 11, 182, 44), ...voci, el(cx - 57, cima, 46, 21)];
}
/** Gli stessi riquadri come {x, y, w, h}, senza l'aria che aggiunge `creaOstacoli`. */
export const riquadri = (elementi) => elementi.map((e) => {
  const nudo = e.matches(".sagola a") && !e.hasAttribute("aria-current"), r = (nudo ? e.querySelector(".organismo") : e).getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height };
});
