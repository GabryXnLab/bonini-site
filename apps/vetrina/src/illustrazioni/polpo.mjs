// Polpo di vetro (ludus-ps5): otto braccia con una fila di ventose, la membrana tesa fra l'una e l'altra, gli occhi su un corpo che si vede attraverso.
import { TAU, campiona, curva, dentro, inchiostro, linea, liscia, mescola, onda1, percorso, pennino, pieno, puntinato, punti, tavola } from "./tratto.mjs";

export default function polpo() {
  const cx = 440;
  const cy = 372;
  const trema = onda1(14);
  const mantello = curva([[cx - 40, cy - 40], [cx - 82, cy - 96], [cx - 98, cy - 186], [cx - 74, cy - 278], [cx - 14, cy - 326], [cx + 50, cy - 312], [cx + 92, cy - 240], [cx + 96, cy - 150], [cx + 74, cy - 80], [cx + 42, cy - 40]], 12);
  const testa = curva([[cx - 40, cy - 48], [cx - 66, cy - 20], [cx - 58, cy + 24], [cx - 20, cy + 46], [cx + 24, cy + 44], [cx + 60, cy + 22], [cx + 66, cy - 20], [cx + 40, cy - 48]], 10);

  // braccia: direzione che gira sempre di più verso la punta
  const dati = [[2.72, 1.35, 430], [0.4, -1.4, 440], [2.35, -1.1, 470], [0.82, 1.2, 460], [2.0, 1.9, 480], [1.16, -2.0, 470], [1.72, -1.5, 500], [1.42, 1.7, 450]];
  const N = 60;
  const bracci = dati.map(([a, ric, l], j) => {
    const p = [[cx + Math.cos(a) * 46, cy + 8 + Math.sin(a) * 34]];
    for (let i = 1; i <= N; i++) {
      const t = i / N;
      const an = a + 0.32 * Math.sin(t * 4.2 + j) * (1 - t) + ric * liscia(0.35, 0.8, t) * 0.9 + ric * 3.1 * Math.max(0, t - 0.62) ** 1.15;
      const s = (l / N) * (1.1 - 0.72 * liscia(0.55, 1, t));
      p.push([p[i - 1][0] + Math.cos(an) * s, p[i - 1][1] + Math.sin(an) * s]);
    }
    const w = (t) => 19 * (1 - t) ** 0.85 + 1.6;
    const lato = (s) => p.map(([x, y], i) => { const b = p[Math.min(N, i + 1)]; const c = p[Math.max(0, i - 1)]; const m = Math.hypot(b[0] - c[0], b[1] - c[1]) || 1; const q = w(i / N) * s; return [x - (q * (b[1] - c[1])) / m, y + (q * (b[0] - c[0])) / m]; });
    return { a, ric, p, w, su: lato(1), giu: lato(-1), lato };
  });

  const braccio = ({ su, giu, lato, w, p, ric }, j) => {
    const forma = percorso([...su, ...[...giu].reverse()], true);
    let ventose = "";
    let fondi = "";
    const s = ric > 0 ? 1 : -1; // ventose sul lato interno del ricciolo
    const fila = lato(s * 0.4);
    for (let t = 0.05; t < 0.97; t += 0.017 + 0.022 * (1 - t)) {
      const i = Math.min(N, Math.round(t * N));
      const q = w(t) * 0.4;
      const [x, y] = fila[i];
      const c = (k) => percorso(campiona((a) => [x + Math.cos(a) * q * k, y + Math.sin(a) * q * k], 9, 0, TAU), true, 0.1);
      ventose += c(1);
      if (q > 2.4) fondi += c(0.42);
    }
    return `<g class="braccio" style="--b:${j}"><path d="${forma}" fill="#13486a" fill-opacity=".7"/>${pieno(forma, 0.14)}${pieno(ventose, 0.2)}${linea(ventose, 1.1, 0.95)}${pieno(fondi, 0.8)}${linea(percorso(lato(-s * 0.35).slice(0, 48)), 0.8, 0.5)}${inchiostro(su, (t) => 3 * (1 - t) + 0.9, j + 3)}${inchiostro(giu, (t) => 2.2 * (1 - t) + 0.9, j + 23)}</g>`;
  };

  // membrana: catenarie fra braccia vicine per angolo
  const ordine = [...bracci].sort((a, b) => a.a - b.a);
  let membrana = "";
  let veli = "";
  for (let i = 0; i < ordine.length - 1; i++) {
    const A = ordine[i].p;
    const B = ordine[i + 1].p;
    const tesa = (f, cal) => { const u = A[Math.round(f * N)]; const v = B[Math.round(f * N)]; return campiona((t) => [mescola(u[0], v[0], t) + (cx - (u[0] + v[0]) / 2) * cal * 4 * t * (1 - t), mescola(u[1], v[1], t) + (cy - (u[1] + v[1]) / 2) * cal * 4 * t * (1 - t)], 14); };
    const orlo = tesa(0.43 + 0.03 * trema(i * 3), 0.2);
    veli += pieno(percorso([...A.slice(0, 26), ...orlo, ...B.slice(0, 26).reverse()], true), 0.1);
    for (const f of [0.12, 0.2, 0.28, 0.36]) membrana += linea(percorso(tesa(f, 0.12)), 0.8, 0.45);
    for (const t of [0.25, 0.5, 0.75]) membrana += linea(percorso([[mescola(A[2][0], B[2][0], t), mescola(A[2][1], B[2][1], t)], orlo[Math.round(t * 14)]]), 0.7, 0.35);
    membrana += inchiostro(orlo, 2.4, i + 60);
  }

  // dentro il mantello: ghiandola, branchie, il nervo che scende fra gli occhi
  const gh = curva([[cx - 2, cy - 236], [cx + 30, cy - 206], [cx + 36, cy - 150], [cx + 14, cy - 104], [cx - 14, cy - 106], [cx - 32, cy - 156], [cx - 24, cy - 212]], 10, true);
  let branchie = "";
  for (const s of [-1, 1]) for (let i = 0; i < 12; i++) { const y = cy - 218 + i * 11; const q = 20 * Math.sin((Math.PI * (i + 1.5)) / 14); branchie += pennino(curva([[cx + s * 46, y], [cx + s * (46 + q * 0.6), y - 6], [cx + s * (46 + q), y + 3]], 5), 2, i + s); }
  const occhio = (s) => {
    const o = [cx + s * 45, cy - 8];
    const e = (q, k = 1) => campiona((a) => [o[0] + Math.cos(a) * q, o[1] + Math.sin(a) * q * k], 28, 0, TAU);
    return `<path d="${percorso(e(25), true)}" fill="#0b3350"/>${pieno(percorso(e(25), true), 0.2)}${inchiostro(e(25), 3, 80 + s)}<path d="${percorso(e(16), true)}" fill="#ffb066" fill-opacity=".75"/>${inchiostro(e(16), 1.6, 83 + s)}<path d="${percorso(e(9, 0.62), true)}" fill="#0a2b44"/><circle cx="${o[0] - 5}" cy="${o[1] - 6}" r="2.8" fill="currentColor"/>`;
  };
  const tutto = [...mantello];
  const ombra = puntinato([cx - 105, cy - 330, cx + 105, cy + 50], (x, y) => {
    const m = dentro(tutto, x, y);
    if (!m && !dentro(testa, x, y)) return 0;
    const f = m ? tutto : testa;
    let b = 0.05;
    for (const d of [9, 22, 40]) { if (!dentro(f, x + d, y + d * 0.2) && y < cy - 40) b += 0.3; if (!dentro(f, x - d, y) && y < cy - 40) b += 0.15; }
    return b + 0.25 * liscia(cy - 120, cy + 20, y);
  }, { prove: 6500, passo: 5.8, seme: 23 });

  return tavola({
    larghezza: 900,
    altezza: 880,
    corpo: `<g class="oscilla">${veli}${membrana}${bracci.map(braccio).join("")}<g class="respiro"><path d="${percorso(mantello, true)}" fill="#1a5f7c" fill-opacity=".62"/>${pieno(percorso(mantello, true), 0.12)}<path d="${percorso(gh, true)}" fill="#ff9c70" fill-opacity=".4"/>${inchiostro(gh, 1.7, 91)}${pieno(branchie, 0.85)}${inchiostro(curva([[cx, cy - 104], [cx + 3, cy - 60], [cx, cy - 12]], 8), 1.8, 92)}</g>` +
      `<path d="${percorso(testa, true)}" fill="#1a5f7c" fill-opacity=".85"/>${pieno(percorso(testa, true), 0.14)}${punti(ombra, 0.82)}${inchiostro(testa, 2.6, 93)}${inchiostro(mantello, (t) => 1.8 + 3 * t, 94)}${occhio(-1)}${occhio(1)}</g>`,
  });
}
