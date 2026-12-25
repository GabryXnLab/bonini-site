// Nautilo (turncost): guscio traslucido, una camera per giro di crescita, ognuna più grande della precedente; l'animale abita solo l'ultima.
import { TAU, campiona, caso, curva, dentro, inchiostro, linea, liscia, onda1, percorso, pennino, pieno, puntinato, punti, tavola } from "./tratto.mjs";

export default function nautilo() {
  const cx = 350;
  const cy = 330;
  const b = Math.log(3) / TAU; // il raggio triplica a ogni giro, come nel guscio vero
  const fine = TAU * 2.98;
  const A = 306;
  const gira = 1.12;
  const rag = (t) => A * Math.exp(b * (t - fine));
  const P = (t, k = 1) => { const r = rag(t) * k; const a = -(t - fine) + gira; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; };
  const trema = onda1(8);
  const interno = 1 / 3;
  const spira = campiona((t) => P(t, 1 + 0.004 * trema(t * 5)), 300, 0.4, fine);
  const doppia = campiona((t) => P(t, 0.972), 260, 2, fine);

  // setti: archi concavi verso l'apertura, dalla parete esterna alla spira precedente
  const setto = (t) => campiona((s) => {
    const k = 0.985 + (interno * 1.02 - 0.985) * s;
    return P(t - 0.02 - 0.3 * Math.sin(Math.PI * s) + 0.13 * s, k);
  }, 18);
  let setti = "";
  let velature = "";
  let sifone = "";
  const camere = [];
  for (let t = fine - 1.95, i = 0; t > 4.6 && i < 34; i++) { camere.push(t); t -= 0.318 + 0.012 * trema(i * 1.7); }
  camere.forEach((t, i) => {
    const s = setto(t);
    setti += inchiostro(s, Math.max(1.1, 4.2 * Math.exp(b * (t - fine)) * 1.6), i + 3);
    if (camere[i + 1]) {
      const dopo = setto(camere[i + 1]);
      const parete = campiona((q) => P(q, 0.975), 6, camere[i + 1], t);
      velature += pieno(percorso([...dopo, ...campiona((q) => P(q, interno * 1.02), 5, camere[i + 1] + 0.11, t + 0.11), ...[...s].reverse(), ...[...parete].reverse()], true, 0.4), i % 2 ? 0.1 : 0.17);
      const k = 0.62;
      sifone += pennino(campiona((q) => P(camere[i + 1] - 0.29 + (t - camere[i + 1]) * q, k), 5), Math.max(0.9, 7 * Math.exp(b * (t - fine))), i);
    }
  });

  // puntinato: ombra raccolta contro ogni setto e verso l'ombelico
  const ombra = puntinato([cx - 330, cy - 330, cx + 330, cy + 330], (x, y) => {
    const dx = x - cx;
    const dy = y - cy;
    const r = Math.hypot(dx, dy);
    if (r < 12) return 0;
    const a = Math.atan2(dy, dx);
    let t = fine - (((a - gira) % TAU) + TAU) % TAU;
    while (rag(t - TAU) > r && t > TAU) t -= TAU;
    const est = rag(t);
    if (r > est * 0.97 || r < est * interno) return 0;
    const k = r / est;
    if (t > camere[0]) return 0.34 * liscia(0.62, 1, k) + 0.22 * liscia(fine, camere[0], t) * liscia(0.7, 0.33, k);
    const s = (0.985 - k) / (0.985 - interno);
    const tt = t + 0.02 + 0.3 * Math.sin(Math.PI * s) - 0.13 * s;
    const i = camere.findIndex((c) => c < tt);
    if (i < 1) return 0.5;
    const f = (tt - camere[i]) / (camere[i - 1] - camere[i]);
    return 0.62 * (1 - f) ** 2.2 + 0.12;
  }, { prove: 12000, passo: 5.8, seme: 12 });

  // fiamme del mantello sul dorso
  let fiamme = "";
  const r = caso(31);
  for (let i = 0; i < 17; i++) {
    const t = fine - TAU * 0.86 + i * 0.235;
    if (t > fine - 1.2) break;
    const l = 0.17 + 0.12 * r();
    const bordo = campiona((q) => P(t + q * 0.13 - 0.05, 0.985), 4);
    const punta = campiona((q) => P(t + 0.02 - 0.16 * q + 0.04 * Math.sin(q * 7), 0.985 - l * q), 6);
    fiamme += percorso([...bordo, ...punta.reverse().slice(0, -1), ...campiona((q) => P(t - 0.05 - 0.13 * q, 0.985 - l * 0.8 * q), 4).reverse()], true);
  }

  // l'animale: cappuccio, occhio a foro di spillo, tentacoli a mazzi
  const esterno = P(fine, 1);
  const attacco = P(fine - 0.02, interno * 1.03);
  const asse = [esterno[0] - attacco[0], esterno[1] - attacco[1]];
  // riferimento della bocca: u dall'attacco al labbro esterno, v verso l'acqua aperta
  const B = ([u, v]) => [attacco[0] + asse[0] * u + asse[1] * v, attacco[1] + asse[1] * u - asse[0] * v];
  const labbro = curva([[1, 0], [0.86, 0.05], [0.6, 0.02], [0.3, 0.05], [0.08, 0.02], [0, 0]].map(B), 9);
  const cappuccio = curva([[0.03, 0.02], [0.0, 0.12], [0.0, 0.32], [0.1, 0.5], [0.27, 0.55], [0.35, 0.47], [0.37, 0.3], [0.4, 0.12], [0.4, 0.02]].map(B), 9);
  const testa = curva([[0.36, 0.42], [0.5, 0.36], [0.68, 0.3], [0.8, 0.2], [0.88, 0.03]].map(B), 9);
  const tent = [];
  const nTent = 25;
  for (let i = 0; i < nTent; i++) {
    const f = ((i * 11) % nTent) / (nTent - 1);
    const [x0, y0] = B([0.28 + 0.5 * f, 0.4 - 0.2 * f + 0.04 * r()]);
    const l = 120 + 130 * r() * (1 - 0.35 * f);
    const base = Math.atan2(-asse[0], asse[1]);
    const a = base - 0.34 + f * 1.0 + 0.24 * (r() - 0.5);
    const ric = (r() - 0.42) * 2.3;
    const pt = [[x0, y0]];
    for (let k = 1; k <= 18; k++) {
      const an = a + ric * (k / 18) ** 2;
      pt.push([pt[k - 1][0] + (Math.cos(an) * l) / 18, pt[k - 1][1] + (Math.sin(an) * l) / 18]);
    }
    const lato = (s) => pt.map(([x, y], k) => { const q = pt[Math.min(18, k + 1)]; const p = pt[Math.max(0, k - 1)]; const m = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; const w = 5.6 * (1 - k / 18) ** 0.55 + 0.6; return [x - (s * w * (q[1] - p[1])) / m, y + (s * w * (q[0] - p[0])) / m]; });
    const g = lato(1);
    const h = lato(-1);
    const forma = percorso([...g, ...[...h].reverse()], true);
    tent.push(`<path d="${forma}" fill="#13486a"/>${pieno(forma, 0.2)}${inchiostro(g, 1.9, i)}${inchiostro(h, 1.1, i + 50)}`);
  }
  const occhio = B([0.52, 0.19]);
  const ell = (rx, ry) => campiona((a) => [occhio[0] + Math.cos(a) * rx, occhio[1] + Math.sin(a) * ry], 30, 0, TAU);
  const forma = [...cappuccio, ...campiona((u) => B([0.4 - 0.4 * u, 0.01]), 4)];
  const xs = forma.map((p) => p[0]);
  const ys = forma.map((p) => p[1]);
  const centro = B([0.02, 0.36]);
  const macchie = puntinato([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], (x, y) => (dentro(forma, x, y) ? 0.2 + 0.75 * liscia(40, 150, Math.hypot(x - centro[0], y - centro[1])) : 0), { prove: 2600, passo: 6, seme: 9 });
  const corpo = percorso([...testa, ...campiona((u) => B([0.88 - 0.5 * u, 0]), 4)], true);

  return tavola({
    larghezza: 860,
    altezza: 700,
    corpo: `<g class="oscilla"><g class="tentacoli">${tent.join("")}</g><path d="${corpo}" fill="#13486a"/>${pieno(corpo, 0.2)}${inchiostro(testa, 2.4, 75)}` +
      `<path d="${percorso(ell(25, 21), true)}" fill="#0b3350"/>${inchiostro(ell(25, 21), 3, 72)}${inchiostro(ell(14, 11), 1.6, 73)}<path d="${percorso(ell(5, 7), true)}" fill="currentColor"/>` +
      `<path d="${percorso(forma, true)}" fill="#13486a"/>${pieno(percorso(forma, true), 0.24)}${punti(macchie, 0.9)}${inchiostro(cappuccio, 4, 71)}` +
      `<g class="guscio">${pieno(percorso([...campiona((t) => P(t), 160, fine - TAU, fine), ...[...labbro]], true), 0.13)}<path d="${fiamme}" fill="#ffb066" fill-opacity=".42"/>${velature}${punti(ombra, 0.78)}<path d="${sifone}" fill="#ffb066" fill-opacity=".8"/>${setti}` +
      `${linea(percorso(doppia), 0.9, 0.6)}${inchiostro(spira, (t) => 1 + 6 * t ** 2.6, 70)}${inchiostro(labbro, 3.4, 74)}</g></g>`,
  });
}
