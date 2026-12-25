// Clione, l'angelo di mare (tinydecider): un corpo piccolo e trasparente, due ali.
import { TAU, campiona, caso, curva, dentro, inchiostro, linea, liscia, percorso, pennino, pieno, puntinato, punti, tavola } from "./tratto.mjs";

export default function clione() {
  const cx = 420;
  const spina = curva([[cx + 6, 96], [cx, 180], [cx - 4, 270], [cx + 2, 380], [cx + 16, 500], [cx + 30, 620], [cx + 26, 730], [cx - 6, 830]], 14);
  const n = spina.length - 1;
  // semilarghezza: testa, collo, torace, addome che si affila nella coda
  const larg = (t) => {
    const testa = 62 * Math.sqrt(Math.max(0, 1 - ((t - 0.115) / 0.125) ** 2));
    const corpo = 88 * Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 0.17) / 0.83)) ** 0.62) ** 0.85;
    return Math.max(testa, corpo, t > 0.15 && t < 0.3 ? 34 : 0);
  };
  const S = (t, k) => {
    const i = Math.min(n - 1, Math.max(1, Math.round(t * n)));
    const [a, b] = [spina[i - 1], spina[i + 1]];
    const m = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const w = larg(t) * k;
    return [spina[Math.round(t * n)][0] - (w * (b[1] - a[1])) / m, spina[Math.round(t * n)][1] + (w * (b[0] - a[0])) / m];
  };
  const bordo = (k) => { const c = []; for (let i = 0; i <= n; i += 2) c.push(S(i / n, k)); return curva(c.slice(0), 2); };
  const sx = bordo(1);
  const dx = bordo(-1);
  const sagoma = [...dx, ...[...sx].reverse()];

  // ali: inserite sotto il collo, una alzata e una che spinge
  const ala = (pt, seme, verso) => {
    const contorno = curva(pt, 12);
    const radice = [pt[0], pt.at(-1)];
    const c = [(radice[0][0] + radice[1][0]) / 2, (radice[0][1] + radice[1][1]) / 2];
    let fibre = "";
    const m = contorno.length;
    for (let i = 6; i < m - 6; i += 5) {
      const [x, y] = contorno[i];
      const o = [mix(radice[0][0], radice[1][0], i / m), mix(radice[0][1], radice[1][1], i / m)];
      const q = campiona((t) => { const u = 0.08 + 0.86 * t; return [mix(o[0], x, u) + verso * 9 * Math.sin(u * Math.PI), mix(o[1], y, u) - 16 * Math.sin(u * Math.PI)]; }, 10);
      fibre += pennino(q, (t) => 1.7 * Math.sin(Math.PI * (0.12 + 0.8 * t)), i + seme);
    }
    // fibre trasversali: due ventagli che si incrociano, come nel muscolo vero
    let trama = "";
    for (const k of [0.36, 0.52, 0.68, 0.82, 0.93]) trama += percorso(curva(contorno.filter((_, i) => i > 8 && i < m - 8 && i % 9 === 0).map(([x, y], i, v) => { const f = i / v.length; const o = [mix(radice[0][0], radice[1][0], f), mix(radice[0][1], radice[1][1], f)]; return [mix(o[0], x, k), mix(o[1], y, k)]; }), 4));
    const xs = contorno.map((p) => p[0]);
    const ys = contorno.map((p) => p[1]);
    const ombra = puntinato([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], (x, y) => {
      if (!dentro(contorno, x, y)) return 0;
      const d = Math.hypot(x - c[0], y - c[1]);
      let b = 0;
      for (const [a, e] of [[0, 14], [0, 30], [verso * 14, 6], [verso * 28, 10]]) if (!dentro(contorno, x + a, y + e)) b += 0.2;
      return b + 0.6 * liscia(130, 20, d);
    }, { prove: 4200, passo: 6.2, seme });
    return `${pieno(percorso(contorno, true), 0.15)}${linea(trama, 0.8, 0.4)}${pieno(fibre, 0.75)}${punti(ombra, 0.8)}${inchiostro(contorno, (t) => 1.6 + 3 * Math.sin(Math.PI * t) ** 2, seme)}`;
  };
  const alaDx = ala([[cx + 34, 262], [cx + 92, 186], [cx + 182, 116], [cx + 286, 92], [cx + 356, 128], [cx + 350, 206], [cx + 276, 282], [cx + 168, 336], [cx + 66, 356]], 13, 1);
  const alaSx = ala([[cx - 38, 262], [cx - 110, 214], [cx - 212, 206], [cx - 312, 248], [cx - 366, 322], [cx - 332, 384], [cx - 236, 396], [cx - 134, 378], [cx - 62, 354]], 29, -1);

  // visceri: massa calda nel torace, che si vede attraverso
  const vis = curva([[cx - 4, 330], [cx + 38, 352], [cx + 58, 420], [cx + 50, 510], [cx + 34, 580], [cx + 14, 598], [cx - 14, 540], [cx - 40, 450], [cx - 36, 366]], 10, true);
  const r = caso(5);
  let granuli = "";
  for (let i = 0; i < 150; i++) {
    const x = cx - 50 + 112 * r();
    const y = 330 + 270 * r();
    const q = 4 + 6 * r();
    if (dentro(vis, x, y) && dentro(vis, x + q, y) && dentro(vis, x - q, y)) granuli += percorso(campiona((a) => [x + Math.cos(a) * q, y + Math.sin(a) * q * 0.8], 8, 0, TAU), true);
  }
  const ombra = puntinato([cx - 100, 80, cx + 120, 840], (x, y) => {
    if (!dentro(sagoma, x, y)) return 0;
    let b = 0.04;
    for (const d of [8, 20, 36]) { if (!dentro(sagoma, x + d, y)) b += 0.3; if (!dentro(sagoma, x - d, y)) b += 0.17; }
    return b;
  }, { prove: 7000, passo: 5.8, seme: 3 });
  // anelli ciliati e strie longitudinali
  let strie = "";
  for (const k of [-0.7, -0.35, 0.3, 0.68]) strie += percorso(campiona((t) => S(t, k), 40, 0.3, 0.97));
  // corna e coni buccali
  const corno = (s) => { const g = curva([[cx + 6 + s * 20, 112], [cx + 6 + s * 34, 74], [cx + 6 + s * 40, 40], [cx + 6 + s * 48, 34], [cx + 6 + s * 54, 46], [cx + 6 + s * 50, 84], [cx + 6 + s * 48, 124]], 8); return `${pieno(percorso(g, true), 0.28)}${inchiostro(g, 2.8, 50 + s)}`; };
  let coni = "";
  for (const [x, l] of [[-15, 26], [0, 34], [15, 27]]) { const g = curva([[cx + 6 + x - 8, 104], [cx + 6 + x * 1.3 - 5, 104 - l * 0.7], [cx + 6 + x * 1.4, 104 - l], [cx + 6 + x * 1.3 + 5, 104 - l * 0.7], [cx + 6 + x + 8, 104]], 6); coni += `<path d="${percorso(g, true)}" fill="#ff9c70" fill-opacity=".6"/>${inchiostro(g, 1.8, 60 + x)}`; }
  const testa = campiona((a) => [cx + 4 + Math.cos(a) * 30, 172 + Math.sin(a) * 34], 30, 0, TAU);

  return tavola({
    larghezza: 840,
    altezza: 880,
    corpo: `<g class="nuota"><g class="ala ala-sx">${alaSx}</g><g class="ala ala-dx">${alaDx}</g>${corno(-1)}${corno(1)}${coni}` +
      `<path d="${percorso(sagoma, true)}" fill="#1a5f7c" fill-opacity=".8"/>${pieno(percorso(sagoma, true), 0.12)}<path d="${percorso(vis, true)}" fill="#ff8f5e" fill-opacity=".62"/><path d="${granuli}" fill="#f7c79a" fill-opacity=".35" stroke="#f7c79a" stroke-width=".9"/><path d="${percorso(testa, true)}" fill="#ff8f5e" fill-opacity=".38"/>${inchiostro(testa, 1.6, 6)}` +
      `${linea(strie, 0.8, 0.5)}${inchiostro(vis, 1.7, 7)}${inchiostro(curva([[cx + 4, 206], [cx, 262], [cx - 2, 332]], 8), 2, 8)}${punti(ombra, 0.85)}${inchiostro(sx, 3, 9)}${inchiostro(dx, 4.2, 10)}</g>`,
  });
}
const mix = (a, b, t) => a + (b - a) * t;
