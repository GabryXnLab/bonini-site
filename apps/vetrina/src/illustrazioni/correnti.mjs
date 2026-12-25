// Correnti, vortici, cavi e isobate: il disegno al tratto che regge insight e infrastruttura. Puro, gira nel build.
import { TAU, campiona, caso, curva, linea, liscia, mescola, onda1, percorso, pennino, pieno, puntinato } from "./tratto.mjs";

/** Un filo di corrente ondulato, largo quanto serve: divide gli strati. */
export function corrente(seme = 1, W = 1200, H = 60) {
  const r = onda1(seme * 13 + 1);
  let s = "";
  for (const [k, w, op] of [[0, 2.6, 0.9], [1, 1.3, 0.55], [2, 1, 0.35]]) {
    s += pieno(pennino(campiona((t) => [t * W, H / 2 + (k - 0.6) * 7 + (15 - k * 2) * r(t * 5 + k * 0.23) + 3 * r(t * 17 + k)], 90), w, seme + k), op);
  }
  return s;
}

/** Un passo di un flusso: la corrente entra a sinistra, fa un vortice, esce a destra. Le tessere accostate si uniscono. */
export function vortice(i, ultimo = false) {
  const W = 300;
  const cy = 66;
  const r = caso(i * 7 + 3);
  let s = "";
  for (let k = 0; k < 7; k++) {
    const y = cy + (k - 3) * 9;
    const spinta = (k - 3 >= 0 ? 1 : -1) * (30 - Math.abs(k - 3) * 4.5);
    const via = campiona((t) => [t * W, y + spinta * Math.exp(-(((t - 0.5) / 0.17) ** 2)) + 1.6 * Math.sin(t * TAU) * (1 + 0.3 * k)], 40);
    s += pieno(pennino(via, (t) => (k === 3 ? 0 : 1 + 1.1 * Math.sin(Math.PI * t) * (0.5 + r() * 0.5)) * (ultimo ? 1 - 0.8 * liscia(0.62, 1, t) : 1) * (i ? 1 : 0.2 + 0.8 * liscia(0, 0.35, t)), i * 9 + k), 0.85);
  }
  const giro = campiona((t) => { const a = 0.6 + t * TAU * (1.9 + i * 0.3); const q = 24 * (1 - t) ** 0.8 + 1; return [W / 2 + Math.cos(a) * q * 1.15, cy + Math.sin(a) * q]; }, 60);
  return s + pieno(pennino(giro, (t) => 3 - 2 * t, i + 80)) + `<circle cx="${W / 2}" cy="${cy}" r="2.6" fill="#ffb066"/>`;
}

/** Un trattino per unità (o per punto percentuale): si contano davvero. */
export function conta(n, seme = 1, perRiga = 50) {
  const r = caso(seme * 31);
  let d = "";
  for (let i = 0; i < n; i++) {
    const x = (i % perRiga) * 11 + Math.floor((i % perRiga) / 10) * 7 + 6 + 2 * r();
    const y = Math.floor(i / perRiga) * 34 + 4 + 3 * r();
    const l = 21 + 4 * r();
    d += pennino([[x, y], [x + 1.5 * r() - 1.4, y + l * 0.5], [x - 2.4 - 2 * r(), y + l]], (t) => 3 - 1.7 * t, i);
  }
  return { d, righe: Math.max(1, Math.ceil(n / perRiga)), larghezza: perRiga * 11 + 40 };
}

/** Radice con filamenti che scendono ai nodi: una colonia sospesa. */
export function colonia(n) {
  const W = 900;
  const H = 190;
  let s = "";
  for (let i = 0; i < n; i++) {
    const x = (W * (i + 0.5)) / n;
    for (let k = 0; k < 5; k++) {
      const q = (k - 2) * 5;
      s += pieno(pennino(curva([[W / 2 + q * 3, 40], [mescola(W / 2, x, 0.22) + q * 2.4, 78 + 3 * k], [mescola(W / 2, x, 0.66) + q * 2, 118 + 5 * k], [x + q * 0.4, 176]], 14), (t) => 0.7 + 1.4 * Math.sin(Math.PI * t), i * 5 + k), k === 2 ? 1 : 0.6);
    }
    s += pieno(pennino(campiona((a) => [x + Math.cos(a) * 9, 178 + Math.sin(a) * 7], 20, 0, TAU), 2.2, i)) + `<circle cx="${x}" cy="178" r="3" fill="#ffb066"/>`;
  }
  const c = campiona((a) => [W / 2 + Math.cos(a) * (62 + 3 * Math.sin(a * 7)), 30 + Math.sin(a) * (17 + 1.6 * Math.sin(a * 9))], 60, 0, TAU);
  return `${s}<path d="${percorso(c, true)}" fill="#1a5f7c"/>${pieno(percorso(c, true), 0.16)}${pieno(pennino(c, 2.6, 4))}`;
}

// ---- carta batimetrica ----
// Posizioni in unità di una tavola 1000 x 620; nessuna profondità scritta: le isobate sono disegno, non misura.
export const CARTA = { W: 1000, H: 620 };
export const LUOGHI = {
  "server-cloud": [690, 190],
  "postazione-casa": [212, 420],
  "router-casa": [420, 505],
};

function quota(x, y, r1, r2) {
  const g = (cx, cy, sx, sy, a = 0) => { const dx = x - cx; const dy = y - cy; const c = Math.cos(a); const s = Math.sin(a); return Math.exp(-(((dx * c + dy * s) / sx) ** 2) - ((-dx * s + dy * c) / sy) ** 2); };
  const v = 1.0 * g(690, 190, 190, 118, -0.35) + 0.42 * g(850, 120, 130, 90) + 0.95 * g(212, 420, 130, 104, 0.5) + 0.74 * g(420, 505, 108, 70, -0.2) + 0.32 * g(300, 470, 190, 90, 0.2) - 0.35 * g(520, 330, 260, 60, -0.75) + 0.24 * g(60, 90, 210, 120) + 0.26 * g(950, 580, 200, 110);
  return v + 0.05 * r1(x / 74 + 0.8 * r2(y / 90)) * r2(y / 66 + 5) + 0.07 * r2(x / 130 + y / 170) + 0.035 * r1((x - y) / 48 + 20);
}

/** Isolinee per quadrati in marcia, cucite in polilinee. */
function isolinee(f, soglia, W, H, p) {
  const nx = Math.ceil(W / p);
  const ny = Math.ceil(H / p);
  const v = Array.from({ length: ny + 1 }, (_, j) => Array.from({ length: nx + 1 }, (_, i) => f(i * p, j * p) - soglia));
  const segm = new Map();
  const chiave = (o, i, j) => `${o}${i},${j}`;
  const punto = (k) => { const [i, j] = k.slice(1).split(",").map(Number); if (k[0] === "o") { const a = v[j][i]; const b = v[j][i + 1]; return [(i + a / (a - b)) * p, j * p]; } const a = v[j][i]; const b = v[j + 1][i]; return [i * p, (j + a / (a - b)) * p]; };
  const lega = (a, b) => { for (const [x, y] of [[a, b], [b, a]]) segm.set(x, [...(segm.get(x) ?? []), y]); };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const [a, b, c, d] = [v[j][i] > 0, v[j][i + 1] > 0, v[j + 1][i + 1] > 0, v[j + 1][i] > 0];
    const lati = [];
    if (a !== b) lati.push(chiave("o", i, j));
    if (b !== c) lati.push(chiave("v", i + 1, j));
    if (c !== d) lati.push(chiave("o", i, j + 1));
    if (d !== a) lati.push(chiave("v", i, j));
    for (let k = 0; k + 1 < lati.length; k += 2) lega(lati[k], lati[k + 1]);
  }
  const linee = [];
  while (segm.size) {
    const capo = [...segm].find(([, l]) => l.length === 1)?.[0] ?? segm.keys().next().value;
    const giro = [capo];
    let ora = capo;
    for (;;) {
      const poi = segm.get(ora)?.[0];
      if (!poi) { segm.delete(ora); break; }
      for (const [x, y] of [[ora, poi], [poi, ora]]) { const l = segm.get(x); l.splice(l.indexOf(y), 1); if (!l.length) segm.delete(x); }
      giro.push(poi);
      ora = poi;
    }
    if (giro.length > 5) linee.push(giro.map(punto));
  }
  return linee;
}

export function carta() {
  const { W, H } = CARTA;
  const r1 = onda1(41);
  const r2 = onda1(77);
  const f = (x, y) => quota(x, y, r1, r2);
  let s = "";
  for (let k = 0; k < 15; k++) {
    const soglia = 0.08 + k * 0.066;
    const maestra = k % 4 === 0;
    const linee = isolinee(f, soglia, W, H, 12);
    if (k > 1 && k % 2 === 0) s += pieno(linee.filter((l) => Math.hypot(l[0][0] - l.at(-1)[0], l[0][1] - l.at(-1)[1]) < 1).map((l) => percorso(l, true, 0.4)).join(""), 0.055, ' fill-rule="evenodd"');
    s += `<g class="isobata" style="--k:${k}">${linea(linee.map((l) => percorso(l, false, 0.4)).join(""), maestra ? 1.7 : 0.85, maestra ? 0.85 : 0.5)}</g>`;
  }
  // secche: puntinato fitto sulle cime
  s += puntinato([0, 0, W, H], (x, y) => 0.75 * liscia(0.62, 1.05, f(x, y)), { prove: 9000, passo: 7, seme: 2 }).map((d, i) => (d ? linea(d, [1.3, 1.9, 2.5][i], 0.75) : "")).join("");
  // la rete privata: un cavo posato sul fondo che unisce i tre luoghi
  const [a, b, c] = Object.values(LUOGHI);
  const tratte = [curva([a, [600, 268], [470, 282], [340, 330], b], 16), curva([b, [286, 474], [350, 520], c], 14), curva([c, [548, 470], [640, 380], [664, 290], a], 16)];
  s += `<g class="cavo">${tratte.map((t) => `<path d="${percorso(t)}" fill="none" stroke="#ffb066" stroke-width="2.4" stroke-dasharray="1 9"/>`).join("")}</g>`;
  for (const [x, y] of Object.values(LUOGHI)) s += `<circle cx="${x}" cy="${y}" r="15" fill="#0b3350" fill-opacity=".8"/>${pieno(pennino(campiona((q) => [x + Math.cos(q) * 13, y + Math.sin(q) * 13], 24, 0, TAU), 2.6, x))}<circle cx="${x}" cy="${y}" r="4.6" fill="#ffb066"/>`;
  return s;
}

/** Bottiglia con il foglio arrotolato, inclinata sull'onda. */
export function bottiglia() {
  const q = curva([[0, -150], [17, -150], [18, -96], [24, -66], [52, -36], [58, 6], [58, 130], [48, 150], [0, 154]], 9);
  const spec = q.map(([x, y]) => [-x, y]);
  const foglio = curva([[-26, -4], [24, -10], [31, 60], [27, 122], [-24, 128], [-31, 60]], 8, true);
  let righe = "";
  for (let i = 0; i < 6; i++) righe += pennino(campiona((t) => [-19 + (i === 5 ? 20 : 38) * t, 18 + i * 17 - 3 * t + 1.6 * Math.sin(t * 15 + i)], 14), 1.7, i);
  const vetro = puntinato([-60, -100, 60, 154], (x, y) => { const l = y < -40 ? 20 : 57; return Math.abs(x) < l ? 0.75 * liscia(l * 0.45, l, x) + 0.3 * liscia(-l * 0.7, -l, x) : 0; }, { prove: 1900, passo: 5.4, seme: 8 });
  const mare = onda1(3);
  let onde = "";
  for (let k = 0; k < 6; k++) onde += pieno(pennino(campiona((t) => [20 + k * 14 + t * (380 - k * 30), 296 + k * 15 + (9 - k) * mare(t * 5 + k * 1.3) + 3 * Math.sin(t * 20 + k)], 50), 3 - k * 0.35, k), 0.95 - k * 0.12);
  return `<g class="galleggia"><g transform="translate(212 196) rotate(28)">` +
    `<path d="${percorso([...q, ...[...spec].reverse()], true)}" fill="#1a5f7c" fill-opacity=".55"/>${pieno(percorso([...q, ...[...spec].reverse()], true), 0.12)}` +
    `${pieno(percorso(foglio, true), 0.75)}${pieno(pennino(foglio, 2, 2))}<path d="${righe}" fill="#0f3f5c"/>` +
    `<path d="M-13-172l26-1 3 40-31 1z" fill="#ffb066" fill-opacity=".75"/>${pieno(pennino([[-13, -172], [13, -173], [16, -133]], 2, 6))}${pieno(pennino([[-13, -172], [-15, -132]], 2, 7))}` +
    `${vetro.map((d, i) => linea(d || "M0 0", [1.3, 1.9, 2.4][i], 0.8)).join("")}${pieno(pennino(q, (t) => 3.6 + 1.4 * t, 3))}${pieno(pennino(spec, 2.8, 4))}${pieno(pennino([[-19, -128], [0, -124], [19, -128]], 2.4, 5))}${pieno(pennino([[-44, -10], [-47, 50], [-44, 104]], 3, 9), 0.5)}</g></g><g class="onde">${onde}</g>`;
}
