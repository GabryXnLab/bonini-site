// Strumenti del disegno a mano: tratti di spessore variabile, puntinato, rumore ripetibile. Puro, gira nel build.
export const TAU = Math.PI * 2;

export function caso(seme) {
  let a = seme >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Rumore 1D liscio, periodico su 256. */
export function onda1(seme) {
  const r = caso(seme);
  const v = Array.from({ length: 256 }, () => r() * 2 - 1);
  return (x) => {
    const i = Math.floor(x);
    const f = x - i;
    const s = f * f * (3 - 2 * f);
    return v[i & 255] * (1 - s) + v[(i + 1) & 255] * s;
  };
}

export const mescola = (a, b, t) => a + (b - a) * t;
export const liscia = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Campiona f(t) su [a, b] in n+1 punti. */
export const campiona = (f, n, a = 0, b = 1) => Array.from({ length: n + 1 }, (_, i) => f(a + ((b - a) * i) / n));

/** Spline di Catmull-Rom che passa per i punti dati. */
export function curva(punti, passi = 10, chiusa = false) {
  const n = punti.length;
  const p = (i) => (chiusa ? punti[(i + n) % n] : punti[Math.min(n - 1, Math.max(0, i))]);
  const out = [];
  const tratti = chiusa ? n : n - 1;
  for (let i = 0; i < tratti; i++) {
    const [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
    for (let k = 0; k < passi; k++) {
      const t = k / passi;
      out.push([0, 1].map((e) => 0.5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t * t + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t * t * t)));
    }
  }
  if (!chiusa) out.push([...p(n - 1)]);
  return out;
}

function sfoltisci(p, toll) {
  if (p.length < 3) return p;
  const tieni = new Uint8Array(p.length);
  tieni[0] = tieni[p.length - 1] = 1;
  const pila = [[0, p.length - 1]];
  while (pila.length) {
    const [i, j] = pila.pop();
    const [ax, ay] = p[i];
    const dx = p[j][0] - ax;
    const dy = p[j][1] - ay;
    const l = Math.hypot(dx, dy);
    let max = toll;
    let k = -1;
    for (let q = i + 1; q < j; q++) {
      const ex = p[q][0] - ax;
      const ey = p[q][1] - ay;
      const d = l < 1e-6 ? Math.hypot(ex, ey) : Math.abs(ex * dy - ey * dx) / l;
      if (d > max) { max = d; k = q; }
    }
    if (k > 0) { tieni[k] = 1; pila.push([i, k], [k, j]); }
  }
  return p.filter((_, i) => tieni[i]);
}

const num = (v) => { const s = String(Math.round(v * 10) / 10); return s === "-0" ? "0" : s.replace(/^(-?)0\./, "$1."); };
const coppia = (x, y) => { const b = num(y); return num(x) + (b[0] === "-" ? "" : " ") + b; };

/** Attributo `d` compatto (coordinate relative, un decimale). */
export function percorso(punti, chiuso = false, toll = 0.18) {
  const p = sfoltisci(punti, toll);
  let [x, y] = p[0].map((v) => Math.round(v * 10) / 10);
  let d = `M${coppia(x, y)}l`;
  for (let i = 1; i < p.length; i++) {
    const nx = Math.round(p[i][0] * 10) / 10;
    const ny = Math.round(p[i][1] * 10) / 10;
    const s = coppia(nx - x, ny - y);
    d += i === 1 || s[0] === "-" ? s : ` ${s}`;
    x = nx; y = ny;
  }
  return d + (chiuso ? "z" : "");
}

/** Tratto di pennino: contorno pieno con spessore w(t), 0..1 lungo la linea, e un tremito minimo della mano. */
export function pennino(punti, w, seme = 1, mano = 0.3) {
  const n = punti.length - 1;
  const r = onda1(seme * 97 + 5);
  const sx = [];
  const dx = [];
  for (let i = 0; i <= n; i++) {
    const a = punti[Math.max(0, i - 1)];
    const b = punti[Math.min(n, i + 1)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / l;
    const ny = (b[0] - a[0]) / l;
    const t = i / n;
    const s = (typeof w === "function" ? w(t) : w * (0.25 + 0.75 * Math.sin(Math.PI * Math.min(1, Math.max(0, t * 0.94 + 0.03))) ** 0.5)) * (1 + mano * r(t * 14)) * 0.5;
    sx.push([punti[i][0] + nx * s, punti[i][1] + ny * s]);
    dx.push([punti[i][0] - nx * s, punti[i][1] - ny * s]);
  }
  return percorso([...sx, ...dx.reverse()], true, 0.2);
}

export function dentro(poligono, x, y) {
  let c = false;
  for (let i = 0, j = poligono.length - 1; i < poligono.length; j = i++) {
    const [xi, yi] = poligono[i];
    const [xj, yj] = poligono[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

/** Puntinato: punti nel riquadro con densità tono(x, y) in 0..1, mai addossati. Restituisce tre `d`, dal punto fine al grosso. */
export function puntinato([x0, y0, x1, y1], tono, { prove = 9000, passo = 5, seme = 7 } = {}) {
  const r = caso(seme);
  const cella = passo;
  const griglia = new Map();
  const strati = ["", "", ""];
  for (let i = 0; i < prove; i++) {
    const x = mescola(x0, x1, r());
    const y = mescola(y0, y1, r());
    const t = tono(x, y);
    if (!(t > 0) || r() > t) continue;
    const dist = passo * (1.25 - 0.85 * Math.min(1, t));
    const cx = Math.floor(x / cella);
    const cy = Math.floor(y / cella);
    let libero = true;
    for (let a = -1; a <= 1 && libero; a++) for (let b = -1; b <= 1 && libero; b++) {
      for (const [px, py] of griglia.get(`${cx + a},${cy + b}`) ?? []) if ((px - x) ** 2 + (py - y) ** 2 < dist * dist) { libero = false; break; }
    }
    if (!libero) continue;
    const k = `${cx},${cy}`;
    if (!griglia.has(k)) griglia.set(k, []);
    griglia.get(k).push([x, y]);
    strati[Math.min(2, Math.floor(t * 2.2 + r() * 0.8))] += `M${coppia(x, y)}h0`;
  }
  return strati;
}

// ---- elementi SVG ----
export const linea = (d, sp = 1, op = 1, extra = "") => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${sp}"${op < 1 ? ` stroke-opacity="${op}"` : ""}${extra}/>`;
export const pieno = (d, op = 1, extra = "") => `<path d="${d}" fill="currentColor"${op < 1 ? ` fill-opacity="${op}"` : ""}${extra}/>`;
/** Contorno inchiostrato: il filo si disegna da solo (classe `filo`), poi arriva il pennino sopra. */
export const inchiostro = (punti, w = 3, seme = 1, op = 1) =>
  `<path class="filo" pathLength="1" d="${percorso(punti)}" fill="none" stroke="currentColor" stroke-width=".9"/>${pieno(pennino(punti, w, seme), op, ' class="penna"')}`;
export const punti = (strati, op = 0.85, f = 1) => `<g class="punti" stroke-opacity="${op}">${strati.map((d, i) => (d ? linea(d, num([1.3, 1.9, 2.6][i] * f)) : "")).join("")}</g>`;

export function tavola({ larghezza, altezza, corpo, vivo = "" }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${larghezza} ${altezza}" width="${larghezza}" height="${altezza}" color="#e4f3ee" stroke-linecap="round" stroke-linejoin="round">${corpo}${vivo}</svg>`;
}
