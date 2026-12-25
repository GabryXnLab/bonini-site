// Radiolario (build-kit): tre gusci di silice uno dentro l'altro, spine a tre lame, il guscio esterno aperto come nelle tavole di Haeckel.
import { TAU, campiona, caso, inchiostro, linea, onda1, percorso, pennino, pieno, puntinato, punti, tavola } from "./tratto.mjs";

const ORO = Math.PI * (3 - Math.sqrt(5));
const sfera = (n) => Array.from({ length: n }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / n;
  const r = Math.sqrt(1 - y * y);
  return [Math.cos(i * ORO) * r, y, Math.sin(i * ORO) * r];
});
const sc = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const vett = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norma = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
const ruota = ([x, y, z], a = 0.42, b = 0.5) => {
  const x1 = x * Math.cos(b) + z * Math.sin(b);
  const z1 = -x * Math.sin(b) + z * Math.cos(b);
  return [x1, y * Math.cos(a) - z1 * Math.sin(a), y * Math.sin(a) + z1 * Math.cos(a)];
};

/** Pori del reticolo: per ogni punto il poligono di Voronoi (dai sei vicini), ristretto e arrotondato. */
function pori(n, stretta) {
  const p = sfera(n).map((q) => ruota(q));
  return p.map((c) => {
    const vicini = p.map((q) => [sc(c, q), q]).sort((a, b) => b[0] - a[0]).slice(1, 7).map((x) => x[1]);
    const u = norma(vett(c, Math.abs(c[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
    const v = vett(c, u);
    vicini.sort((a, b) => Math.atan2(sc(a, v), sc(a, u)) - Math.atan2(sc(b, v), sc(b, u)));
    const angoli = vicini.map((a, i) => {
      const b = vicini[(i + 1) % vicini.length];
      let o = norma(vett([a[0] - c[0], a[1] - c[1], a[2] - c[2]], [b[0] - c[0], b[1] - c[1], b[2] - c[2]]));
      if (sc(o, c) < 0) o = o.map((x) => -x);
      return norma(o.map((x, k) => c[k] + (x - c[k]) * stretta));
    });
    return { c, angoli };
  });
}

function tondo(angoli, cx, cy, R, k = 1) {
  const m = angoli.length;
  const c = angoli.reduce((s, a) => [s[0] + a[0] / m, s[1] + a[1] / m], [0, 0]);
  const pt = angoli.map((a) => [cx + (c[0] + (a[0] - c[0]) * k) * R, cy - (c[1] + (a[1] - c[1]) * k) * R]);
  const out = [];
  for (let i = 0; i < m; i++) {
    const a = pt[i];
    const b = pt[(i + 1) % m];
    const d = pt[(i + 2) % m];
    const m1 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const m2 = [(b[0] + d[0]) / 2, (b[1] + d[1]) / 2];
    for (let t = 0; t < 1; t += 0.34) out.push([(1 - t) ** 2 * m1[0] + 2 * t * (1 - t) * b[0] + t * t * m2[0], (1 - t) ** 2 * m1[1] + 2 * t * (1 - t) * b[1] + t * t * m2[1]]);
  }
  return percorso(out, true, 0.32);
}

export default function radiolario() {
  const W = 900;
  const H = 900;
  const cx = 440;
  const cy = 460;
  const R = 232;
  const r = caso(11);
  const orlo = onda1(4);
  // lo squarcio: una calotta di fronte in alto a destra, con l'orlo che segue i pori
  const centroTaglio = norma([0.5, 0.42, 0.76]);
  const aperto = (c) => sc(c, centroTaglio) > 0.79 + 0.035 * orlo(Math.atan2(c[1], c[0]) * 7);

  const guscio = (n, raggio, stretta, taglio) => {
    let fronte = "";
    let spessore = "";
    let retro = "";
    let strappo = "";
    for (const { c, angoli } of pori(n, stretta)) {
      if (c[2] < -0.12) { if (c[2] < -0.3) retro += tondo(angoli, cx, cy, raggio * 0.985); continue; }
      if (taglio && aperto(c)) { if (sc(c, centroTaglio) < 0.85) strappo += tondo(angoli, cx, cy, raggio, 1.18); continue; }
      if (c[2] < 0.1) continue;
      fronte += tondo(angoli, cx, cy, raggio);
      // lo spessore della silice: lo stesso poro, più piccolo e spostato verso il centro
      spessore += tondo(angoli.map(([x, y]) => [x * 0.965, y * 0.965]), cx, cy, raggio, 0.74);
    }
    return { fronte, spessore, retro, strappo };
  };
  const fuori = guscio(300, R, 0.74, true);
  const mezzo = guscio(130, R * 0.5, 0.74, false);
  const nucleo = guscio(46, R * 0.24, 0.72, false);

  // spine
  const direzioni = sfera(30).map((q) => ruota(q, 1.1, 0.2)).filter((d) => Math.hypot(d[0], d[1]) > 0.42);
  let dietro = "";
  let davanti = "";
  direzioni.forEach((d, i) => {
    const l = R * (1.52 + 0.28 * r());
    const lar = 21 + 7 * r();
    const piano = Math.hypot(d[0], d[1]);
    const u = [d[0] / piano, -d[1] / piano];
    const base = d[2] > 0 ? R * 0.985 : Math.sqrt(Math.max(0, R * R)) * 0.97;
    const a = [cx + d[0] * base, cy - d[1] * base];
    const b = [cx + d[0] * l, cy - d[1] * l];
    const lung = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (lung < 34) return;
    const profilo = (t) => lar * 0.5 * (0.62 + 0.62 * Math.sin(Math.min(1, t * 2.6) * Math.PI * 0.62)) * (1 - t) ** 0.8;
    const lato = (s) => campiona((t) => [a[0] + u[0] * lung * t - u[1] * s * profilo(t), a[1] + u[1] * lung * t + u[0] * s * profilo(t)], 22);
    const g = [lato(1), lato(-1)];
    const forma = percorso([...g[0], ...[...g[1]].reverse()], true);
    const s = `${pieno(forma, 0.14)}${inchiostro(g[0], 2.6, i, 1)}${inchiostro(g[1], 1.6, i + 40, 0.9)}${linea(percorso(lato(0.16)), 1.1, 0.8)}${linea(percorso(lato(0.55).slice(0, 15)), 0.7, 0.6)}${linea(percorso(lato(0.75).slice(1, 12)), 0.7, 0.5)}`;
    if (d[2] > -0.05) davanti += s; else dietro += s;
  });
  // spinette ai nodi, solo sul bordo
  let spinette = "";
  for (let i = 0; i < 74; i++) {
    const a = (i / 74) * TAU + 0.03 * r();
    const l = 15 + 13 * r();
    spinette += pennino(campiona((t) => [cx + Math.cos(a + t * 0.02) * (R + 1 + l * t), cy + Math.sin(a + t * 0.02) * (R + 1 + l * t)], 4), (t) => 3.6 * (1 - t) + 0.3, i);
  }

  const cerchio = (raggio, a0 = 0, a1 = TAU) => campiona((a) => [cx + Math.cos(a) * raggio, cy + Math.sin(a) * raggio], 90, a0, a1);
  const ombra = puntinato([cx - R, cy - R, cx + R, cy + R], (x, y) => {
    const dx = (x - cx) / R;
    const dy = (y - cy) / R;
    const q = dx * dx + dy * dy;
    if (q > 0.985) return 0;
    const z = Math.sqrt(1 - q);
    const luce = -0.5 * dx - 0.62 * dy + 0.6 * z;
    return Math.max(0, 0.72 - luce) ** 1.5 * 0.9;
  }, { prove: 7000, passo: 6.4, seme: 3 });

  return tavola({
    larghezza: W,
    altezza: H,
    corpo: `<g class="dietro" opacity=".6">${dietro}</g><g class="respiro">` +
      `<circle cx="${cx}" cy="${cy}" r="${R}" fill="#0b3350" fill-opacity=".72"/>${linea(fuori.retro, 0.7, 0.28)}` +
      `<g class="interno"><circle cx="${cx}" cy="${cy}" r="${R * 0.5}" fill="currentColor" fill-opacity=".1"/>${linea(mezzo.retro, 0.6, 0.16)}${linea(nucleo.fronte, 1.2, 0.8)}<circle cx="${cx}" cy="${cy}" r="${R * 0.24}" fill="#ffb066" fill-opacity=".2"/>${linea(mezzo.fronte, 1.5, 0.95)}${linea(mezzo.spessore, 0.6, 0.45)}${inchiostro(cerchio(R * 0.5), 2.2, 3)}</g>` +
      `${pieno(fuori.fronte + fuori.spessore, 0.13, ' fill-rule="evenodd"')}${linea(fuori.fronte, 1.7)}${linea(fuori.spessore, 0.7, 0.55)}${linea(fuori.strappo, 1.1, 0.7, ' stroke-dasharray="22 30"')}` +
      `${punti(ombra, 0.75)}${inchiostro(cerchio(R), (t) => 2.2 + 2.6 * Math.max(0, Math.sin(t * TAU + 0.6)), 9)}${pieno(spinette)}</g><g class="davanti">${davanti}</g>`,
  });
}
