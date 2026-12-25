// Sifonoforo a spirale (Apolemia): una colonia in fila, ogni anello un gruppo di animali. È la schermata di caricamento: gli
// anelli si accendono dal lembo esterno verso l'occhio e stanno a profondità crescente, così all'uscita ci si passa dentro.
// Spazio di un anello: lungo il tronco +x (verso l'occhio), +y in fuori, passo 100.
import { TAU, campiona, caso, curva, linea, mescola, percorso, pennino, pieno } from "./tratto.mjs";

export const PROSPETTIVA = 60; // em, la stessa di styles/caricamento.css
export const PROFONDITA = 130;
const GIRI = 2.45;
const PER_GIRO = 17;
const CRESCITA = 2.25; // rapporto fra un giro e il seguente
// quanto basta al disegno e non di più: ogni anello è un livello del compositore e il vuoto attorno costa come il pieno
const RIQUADRI = { gruppo: [-88, -66, 166, 262], doppia: [-80, -92, 156, 190] };

const alone = (y, r, id = "sf-alone") => `<circle cy="${y}" r="${r}" fill="url(#${id})"/>`;
const segno = (p, w, seme, op) => pieno(pennino(p, w, seme), op);

// campana natatoria: calice di vetro col cavo dentro e i canali; `verso` 1 in fuori, -1 in dentro
function campana(verso, seme, piega, k = 1, x0 = 0, tenue = 1) {
  const g = (pt) => pt.map(([x, y]) => [x0 + x * 0.94 * k - (y * k * piega) / 80, verso * (y * k + 5)]);
  const guscio = g(curva([[-3, 0], [-22, 10], [-36, 34], [-35, 62], [-22, 80], [0, 76], [22, 81], [36, 61], [35, 33], [21, 9], [3, 0]], 7));
  const cavo = g(curva([[-15, 77], [-24, 58], [-19, 36], [0, 25], [19, 36], [24, 58], [15, 77]], 6));
  const lume = g([[0, 40]])[0];
  return `<ellipse cx="${lume[0].toFixed(1)}" cy="${lume[1].toFixed(1)}" rx="${40 * k}" ry="${46 * k}" fill="url(#sf-vetro)" fill-opacity="${tenue}"/>` +
    segno(guscio, 1.5, seme, 0.75 * tenue) + pieno(percorso(cavo, true), 0.1 * tenue) + segno(cavo, 0.9, seme + 1, 0.55 * tenue) +
    linea(percorso(g(campiona((a) => [Math.cos(a) * 15, 77 + Math.sin(a) * 4], 12, 0, TAU)), true), 0.8, 0.7 * tenue) +
    [-20, -8, 9, 21].map((x) => linea(percorso(g(curva([[0, 4], [x * 1.25, 34], [x * 0.9, 75]], 6))), 0.45, 0.45 * tenue)).join("") +
    segno(g(curva([[-29, 30], [-31, 46], [-27, 62]], 5)), 2.6, seme + 3, 0.6 * tenue);
}

// frangia di tentacoli: fili sottilissimi, di lunghezza diversa, con le gemme luminose appese
function frangia(seme, quanti, lungo) {
  const r = caso(seme);
  let fili = "", lunghi = "", fini = "", grosse = "";
  for (let i = 0; i < quanti; i++) {
    const x = -44 + (88 * (i + r() * 0.8)) / quanti;
    const l = lungo * (0.35 + 0.65 * r() ** 1.4);
    const o = 5 + 9 * r();
    const f = r() * TAU;
    const p = campiona((t) => [x - 28 * t * t - 6 * t + o * t * Math.sin(f + t * 6.5), 4 + l * t], 16);
    if (i % 3) fili += percorso(p); else lunghi += percorso(p);
    for (let k = 4 + Math.floor(r() * 3); k <= 16; k += 2 + Math.floor(r() * 3)) {
      const d = `M${p[k][0].toFixed(1)} ${p[k][1].toFixed(1)}h0`;
      if (r() < 0.22) grosse += d; else fini += d;
    }
  }
  return linea(fili, 0.5, 0.42) + linea(lunghi, 0.85, 0.7) + linea(fini, 1.7, 0.75) + linea(grosse, 3.2, 0.95);
}

const doppia = (seme) => `${alone(0, 78)}${frangia(seme, 7, 92)}${campana(1, seme, 16)}${campana(-1, seme + 7, 20)}`;

// gruppo del sifosoma: la frangia, due animali di vetro e il polipo che mangia, l'unica cosa calda
function gruppo(seme, lungo, [x1, k1], [x2, k2]) {
  const polipo = curva([[-9, 3], [-15, 17], [-12, 32], [-15, 44], [-9, 49], [-3, 45], [-4, 32], [0, 17], [-4, 3]], 6);
  return `${alone(14, 78)}${frangia(seme, 13, lungo)}${campana(1, seme, 30, k1, x1, 0.9)}${campana(-1, seme + 5, 26, k2, x2, 0.8)}` +
    `<ellipse cx="-9" cy="30" rx="26" ry="34" fill="url(#sf-brace)"/><path d="${percorso(polipo, true)}" fill="url(#sf-polipo)"/>${segno(polipo, 0.9, seme + 5, 0.55)}`;
}

const SIMBOLI = {
  a: gruppo(11, 188, [24, 0.62], [-14, 0.5]),
  b: gruppo(23, 160, [22, 0.72], [16, 0.42]),
  c: gruppo(37, 190, [-36, 0.55], [2, 0.56]),
  d: doppia(51),
  e: doppia(73),
};

/** I pezzi condivisi: una volta sola in pagina, gli anelli li richiamano con <use>. */
export const definizioni = () => {
  const sfuma = (id, colore, k) => `<radialGradient id="${id}"><stop offset="0" stop-color="${colore}" stop-opacity="${k}"/><stop offset=".35" stop-color="${colore}" stop-opacity="${k * 0.42}"/><stop offset="1" stop-color="${colore}" stop-opacity="0"/></radialGradient>`;
  return `<defs>${sfuma("sf-alone", "var(--bio-ciano-alone)", 0.3)}${sfuma("sf-brace", "var(--notte-caldo-alone)", 0.5)}${sfuma("sf-polipo", "var(--notte-caldo-centro)", 0.95)}<radialGradient id="sf-vetro"><stop offset=".3" stop-color="var(--bio-ciano-impulso)" stop-opacity=".05"/><stop offset=".86" stop-color="var(--bio-ciano-impulso)" stop-opacity=".26"/><stop offset="1" stop-color="var(--bio-ciano-impulso)" stop-opacity="0"/></radialGradient>${Object.entries(SIMBOLI).map(([id, d]) => `<g id="sf-${id}">${d}</g>`).join("")}</defs>`;
};

const n1 = (v) => String(Math.round(v * 100) / 100);

/** Gli anelli dal lembo all'occhio: posizione e scala nel mondo (em), rotazione, disegno e tratto di tronco. */
export function anelli() {
  const n = Math.round(GIRI * PER_GIRO);
  const b = Math.log(CRESCITA) / TAU;
  const angolo = (i) => 0.55 - (i / PER_GIRO) * TAU; // antiorario: il fuori resta a +y
  const raggio = (i) => 47 * Math.exp((-b * i * TAU) / PER_GIRO) * (1 + 0.035 * Math.sin(i * 1.9));
  // nel mondo: più in fondo, più largo, così vista da qui resta una spirale piana
  const mondo = (i) => {
    const z = (PROFONDITA * i) / (n - 1);
    const r = (raggio(i) * (PROSPETTIVA + z)) / PROSPETTIVA;
    return [Math.cos(angolo(i)) * r, Math.sin(angolo(i)) * r, -z];
  };
  return Array.from({ length: n }, (_, i) => {
    const [p, q, c] = [mondo(i - 0.5), mondo(i + 0.5), mondo(i)];
    const [dx, dy, dz] = q.map((v, k) => v - p[k]);
    const rot = Math.atan2(dy, dx);
    const tuffo = Math.atan2(-dz, Math.hypot(dx, dy)); // l'anello segue il tronco in profondità: in volo i pezzi combaciano
    const passo = Math.hypot(dx, dy, dz); // em per 100 unità del disegno
    const asse = [Math.cos(rot) * Math.cos(tuffo), Math.sin(rot) * Math.cos(tuffo), -Math.sin(tuffo)];
    const locale = (j) => {
      const d = mondo(j).map((v, k) => ((v - c[k]) / passo) * 100);
      return [d[0] * asse[0] + d[1] * asse[1] + d[2] * asse[2], d[1] * Math.cos(rot) - d[0] * Math.sin(rot)];
    };
    const testa = i > n * 0.6;
    return {
      x: n1(c[0]), y: n1(c[1]), z: n1(c[2]), rot: n1((rot * 180) / Math.PI), tuffo: n1((tuffo * 180) / Math.PI), s: n1(passo),
      riquadro: RIQUADRI[testa ? "doppia" : "gruppo"],
      disegno: testa ? "de"[i % 2] : "abcab"[(i * 3) % 5],
      tronco: percorso(campiona(locale, 8, i - 0.51, i + 0.51)),
      ciano: Math.round(50 + 50 * Math.sin(i * 0.42)), viola: Math.round(34 * Math.max(0, Math.sin(i * 0.31 - 1.2))),
    };
  });
}

/** Neve marina nello stesso spazio: all'uscita sfila di lato e dà la velocità. */
export function neve(n = 26, seme = 5) {
  const r = caso(seme);
  return Array.from({ length: n }, () => {
    const z = 20 - r() * 140;
    const k = (PROSPETTIVA - z) / PROSPETTIVA;
    const a = r() * TAU;
    const d = (16 + 62 * r()) * k;
    return { x: n1(Math.cos(a) * d), y: n1(Math.sin(a) * d * 0.7), z: n1(z), g: n1((0.25 + 0.5 * r() ** 3) * k) };
  });
}
