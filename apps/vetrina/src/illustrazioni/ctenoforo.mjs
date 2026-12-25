// Ctenoforo, Bolinopsis (kagami): due lobi di vetro e otto file di pettini che scompongono la luce.
import { TAU, campiona, curva, dentro, inchiostro, linea, liscia, percorso, pennino, pieno, puntinato, punti, tavola } from "./tratto.mjs";

const IRIDE = ["#8fe9f2", "#a8f0c6", "#f2e6a0", "#f3b58a", "#d9a6e8", "#9db4f5"];

export default function ctenoforo() {
  const cx = 400;
  const spec = (pt) => pt.map(([x, y]) => [2 * cx - x, y]);
  // sagoma: metà destra dal polo in alto al lembo del lobo, poi il rientro verso la bocca
  const destra = curva([[cx, 72], [cx + 52, 62], [cx + 128, 92], [cx + 188, 172], [cx + 232, 290], [cx + 262, 410], [cx + 278, 530], [cx + 266, 648], [cx + 214, 736], [cx + 134, 770], [cx + 62, 748], [cx + 26, 684], [cx + 42, 622], [cx + 36, 574], [cx, 562]], 12);
  const sinistra = spec(destra).map(([x, y], i) => [x + 10 * Math.sin(i * 0.05), y - 14 * liscia(480, 800, y)]);
  const sagoma = [...destra, ...[...sinistra].reverse()];

  // file di pettini: meridiani del corpo; ogni pettine è un ventaglio di ciglia
  const meridiano = (k, giu) => (t) => {
    const y = 112 + (giu - 112) * t;
    const semi = 196 * Math.sin(Math.min(1, 0.12 + t * 0.98) * Math.PI * 0.5) ** 0.72 * (1 + 0.42 * liscia(0.62, 1, t) * Math.abs(k));
    return [cx + k * semi, y - 20 * (1 - k * k) * (1 - t)];
  };
  let file = "";
  let retro = "";
  [[-0.95, 640], [-0.42, 520], [0.42, 520], [0.95, 652], [-0.68, 470], [0.7, 476]].forEach(([k, giu], j) => {
    const f = meridiano(k, giu);
    const dietro = j > 3;
    const n = dietro ? 30 : Math.round((giu - 112) / 11.5);
    const colori = IRIDE.map(() => "");
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const [x, y] = f(t);
      const [x2, y2] = f(Math.min(1, t + 0.01));
      const l = Math.hypot(x2 - x, y2 - y) || 1;
      const u = [(x2 - x) / l, (y2 - y) / l];
      const larg = (dietro ? 6 : 13.5) * (0.5 + 0.5 * Math.sin(Math.PI * Math.min(1, t + 0.18))) * (1 - 0.35 * Math.abs(k));
      const arco = campiona((s) => [x + u[1] * larg * s - u[0] * 4.5 * (1 - s * s), y - u[0] * larg * s - u[1] * 4.5 * (1 - s * s)], 6, -1, 1);
      const c = Math.floor((i * 0.37 + j * 1.7) % IRIDE.length);
      if (dietro) retro += percorso(arco);
      else {
        colori[c] += pennino(arco, 3.4, i);
        // le ciglia, che pendono verso il basso
        for (let q = -2; q <= 2; q++) colori[c] += pennino([[x + (u[1] * larg * q) / 2.6, y - (u[0] * larg * q) / 2.6], [x + (u[1] * larg * q) / 2.4 + u[0] * 7.5, y - (u[0] * larg * q) / 2.4 + u[1] * 7.5]], (z) => 1.3 * (1 - z) + 0.3, i + q);
      }
    }
    if (!dietro) {
      const bordo = (s) => campiona((t) => { const [x, y] = f(0.01 + t * 0.99); return [x + s * 15 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.15)) * (1 - 0.35 * Math.abs(k)), y]; }, 26);
      file += `${linea(percorso(bordo(1)), 0.8, 0.5)}${linea(percorso(bordo(-1)), 0.8, 0.5)}<g class="pettini" style="--f:${j}">${colori.map((d, c) => (d ? `<path d="${d}" fill="${IRIDE[c]}"/>` : "")).join("")}</g>`;
    }
  });

  // canali dei lobi: serpentine che scendono, girano e risalgono
  let canali = "";
  for (const verso of [1, -1]) {
    const m = (pt) => (verso > 0 ? pt : spec(pt).map(([x, y]) => [x, y - 14 * liscia(480, 800, y)]));
    canali += inchiostro(m(curva([[cx + 178, 500], [cx + 218, 580], [cx + 222, 656], [cx + 180, 712], [cx + 124, 702], [cx + 100, 650], [cx + 124, 602], [cx + 156, 616], [cx + 160, 658], [cx + 138, 662]], 10)), 2.6, 5 + verso);
    canali += inchiostro(m(curva([[cx + 92, 520], [cx + 84, 590], [cx + 66, 660], [cx + 88, 724], [cx + 150, 746], [cx + 218, 712], [cx + 248, 636], [cx + 242, 540]], 10)), 1.7, 8 + verso);
    // frange muscolari del lobo
    for (let i = 0; i < 26; i++) {
      const t = i / 25;
      const a = 0.35 + t * 2.5;
      const p = [cx + 152 + Math.cos(a) * 108, 652 + Math.sin(a) * 100];
      const q = [cx + 152 + Math.cos(a) * (76 - 12 * Math.sin(i * 2.4)), 650 + Math.sin(a) * (70 - 12 * Math.sin(i * 1.7))];
      canali += linea(percorso(m([p, q])), 0.7, 0.4);
    }
  }
  // auricole: quattro lembi ciliati attorno alla bocca
  let auricole = "";
  for (const [s, dx, l] of [[1, 40, 100], [-1, 40, 94], [1, 13, 74], [-1, 13, 80]]) {
    const f = (t) => [cx + s * (dx + 34 * Math.sin(t * 2.5) * (dx / 46)), 548 + l * t];
    const g = campiona((t) => { const [x, y] = f(t); return [x + 11 * Math.sin(Math.PI * t * 0.9 + 0.2), y]; }, 14);
    const h = campiona((t) => { const [x, y] = f(t); return [x - 11 * Math.sin(Math.PI * t * 0.9 + 0.2), y]; }, 14);
    auricole += `${pieno(percorso([...g, ...[...h].reverse()], true), 0.2)}${inchiostro(g, 2, dx + s)}${inchiostro(h, 2, dx - s)}`;
    for (let i = 1; i < 14; i++) auricole += linea(percorso([g[i], [g[i][0] + 7, g[i][1] + 5]]), 0.8, 0.7) + linea(percorso([h[i], [h[i][0] - 7, h[i][1] + 5]]), 0.8, 0.7);
  }
  // faringe e statocisti
  const far = (s) => curva([[cx + s * 5, 196], [cx + s * 14, 240], [cx + s * 34, 330], [cx + s * 40, 420], [cx + s * 30, 500], [cx + s * 36, 552]], 9);
  let pieghe = "";
  for (let i = -3; i <= 3; i++) pieghe += linea(percorso(campiona((t) => [cx + i * (3 + 8 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.1))) + 2 * Math.sin(t * 16 + i), 226 + 300 * t], 26)), 0.8, 0.55);
  const stato = campiona((a) => [cx + Math.cos(a) * 13, 100 + Math.sin(a) * 11], 24, 0, TAU);

  const ombra = puntinato([100, 60, 700, 810], (x, y) => {
    if (!dentro(sagoma, x, y)) return 0;
    let t = 0;
    for (const d of [10, 24, 44]) for (const [a, b] of [[1, 0.1], [-1, 0.1], [0.5, 0.8], [-0.5, 0.8], [0, -1]]) if (!dentro(sagoma, x + a * d, y + b * d)) t += 0.13;
    return t * (0.75 + 0.35 * liscia(-150, 200, x - cx));
  }, { prove: 11000, passo: 6.4, seme: 17 });

  return tavola({
    larghezza: 800,
    altezza: 800,
    corpo: `<g class="respiro">${pieno(percorso(sagoma, true), 0.11)}<path d="${percorso(sagoma, true)}" fill="#1a6a86" fill-opacity=".32"/>${linea(retro, 1.3, 0.35)}` +
      `<path d="${percorso([...far(1), ...far(-1).reverse()], true)}" fill="#ffb066" fill-opacity=".2"/>${pieghe}${inchiostro(far(1), 2.2, 21)}${inchiostro(far(-1), 2.2, 22)}${canali}${auricole}${punti(ombra, 0.8)}` +
      `<circle cx="${cx}" cy="100" r="5" fill="#ffb066"/>${inchiostro(stato, 1.8, 30)}${inchiostro([[cx, 112], [cx, 160], [cx + 1, 198]], 2, 31)}${inchiostro([[cx - 13, 104], [cx - 40, 118], [cx - 60, 140]], 1.4, 32)}${inchiostro([[cx + 13, 104], [cx + 40, 118], [cx + 60, 140]], 1.4, 33)}` +
      `${file}${inchiostro(destra, (t) => 1.6 + 3.4 * Math.sin(Math.PI * t) ** 2, 41)}${inchiostro(sinistra, (t) => 1.4 + 2.2 * Math.sin(Math.PI * t) ** 2, 42)}</g>`,
  });
}
