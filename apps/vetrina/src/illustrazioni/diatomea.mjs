// Diatomea a disco (techne-bench): areole in ordine esatto, sei settori alterni in rilievo, bordo graduato. In basso la stessa valva di profilo.
import { TAU, campiona, inchiostro, linea, liscia, onda1, percorso, pennino, pieno, puntinato, punti, tavola } from "./tratto.mjs";

export default function diatomea() {
  const cx = 430;
  const cy = 400;
  const R = 350;
  const trema = onda1(21);
  const P = (a, r) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  const cerchio = (r, n = 120, k = 0.5) => campiona((a) => P(a, r + k * trema(a * 9 + r)), n, 0, TAU);
  const settore = (a) => Math.cos(a * 3 + 0.5); // >0 in rilievo, <0 infossato

  // areole: anelli di celle a sei lati, sfalsate, che crescono verso il bordo
  let alte = "";
  let basse = "";
  let fondo = "";
  let r = 62;
  let fila = 0;
  while (r < R * 0.845) {
    const passo = 12.5 + 8.5 * (r / R);
    const n = Math.round((TAU * r) / passo / 6) * 6;
    for (let i = 0; i < n; i++) {
      const a = ((i + (fila % 2) / 2) / n) * TAU;
      const s = settore(a);
      if (Math.abs(s) < 0.1) continue;
      const [x, y] = P(a, r);
      const q = passo * (s > 0 ? 0.42 : 0.33);
      const e = campiona((t) => [x + Math.cos(a + t * TAU) * q * (0.94), y + Math.sin(a + t * TAU) * q], 6);
      const d = percorso(e, true, 0.1);
      if (s > 0) {
        alte += d;
        fondo += percorso(e.map(([px, py]) => [x + (px - x) * 0.52 + 1.2, y + (py - y) * 0.52 + 1.4]), true, 0.1);
      } else basse += d;
    }
    r += passo * 0.88;
    fila++;
  }

  // confini dei settori: sei nervature doppie, leggermente arcuate
  let nervi = "";
  for (let k = 0; k < 6; k++) {
    const a0 = ((k + 0.5) * Math.PI - 0.5) / 3;
    for (const s of [-1, 1]) nervi += inchiostro(campiona((t) => P(a0 + s * (0.012 + 0.03 * (1 - t)), 56 + (R * 0.86 - 56) * t), 14), 2.2, k * 2 + s + 3);
  }
  // rosetta centrale
  let rosetta = "";
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + 0.16;
    rosetta += percorso(campiona((t) => { const b = t * TAU; const [x, y] = P(a, 25); return [x + Math.cos(b) * 12 * Math.cos(a) - Math.sin(b) * 9 * Math.sin(a), y + Math.cos(b) * 12 * Math.sin(a) + Math.sin(b) * 9 * Math.cos(a)]; }, 16), true);
  }
  // bordo: strie, tacche ogni 3 gradi e più lunghe ogni 15, processi spinosi
  let strie = "";
  let tacche = "";
  let spine = "";
  for (let i = 0; i < 360; i++) {
    const a = (i / 360) * TAU;
    if (i % 3) strie += percorso([P(a, R * 0.875), P(a, R * 0.925)]);
    else tacche += pennino([P(a, R * 0.868), P(a, R * 0.9), P(a, i % 15 ? R * 0.955 : R * 0.985)], i % 15 ? 1.6 : 3, i);
    if (i % 15 === 0) spine += pennino(campiona((t) => P(a + 0.012 * t, R * 1.002 + 15 * t), 3), (t) => 4.2 * (1 - t) + 0.4, i);
  }

  const ombra = puntinato([cx - R, cy - R, cx + R, cy + R], (x, y) => {
    const dx = x - cx;
    const dy = y - cy;
    const d = Math.hypot(dx, dy);
    if (d > R * 0.86 || d < 44) return 0;
    const s = settore(Math.atan2(dy, dx));
    const incavo = s < 0 ? 0.42 + 0.5 * liscia(-0.05, -0.5, s) * liscia(R * 0.86, R * 0.3, d) : 0.16 * liscia(0.5, 0, s);
    return incavo * (0.55 + 0.45 * ((dx + dy) / (R * 1.4)));
  }, { prove: 9000, passo: 6.6, seme: 5 });

  // profilo: la scatola di silice vista di taglio, con le due valve che si incastrano
  const px = 690;
  const py = 812;
  const L = 196;
  const ond = (t, s) => 9 * Math.sin(t * Math.PI * 3) * s;
  const lato = (s, h) => campiona((t) => [px - L + 2 * L * t, py + s * (h + 13 * Math.sin(Math.PI * t) ** 0.35 + ond(t, 1) * 0.5)], 40);
  let cintura = "";
  for (let i = 1; i < 84; i++) { const x = px - L + (2 * L * i) / 84; cintura += `M${x.toFixed(1)} ${py - 20}v${i % 6 ? 11 : 18}M${(x + 2).toFixed(1)} ${py + 20}v-${i % 6 ? 11 : 16}`; }
  const profilo = `<g class="profilo">${pieno(percorso([...lato(-1, 30), ...lato(1, 30).reverse()], true), 0.16)}${inchiostro(lato(-1, 30), 3, 61)}${inchiostro(lato(1, 30), 3.4, 62)}` +
    `${inchiostro(campiona((t) => [px - L - 4 + (2 * L + 8) * t, py - 3 + 1.5 * Math.sin(t * 9)], 20), 2, 63)}${inchiostro(campiona((t) => [px - L + 5 + (2 * L - 10) * t, py + 5], 12), 1.2, 64)}` +
    `${linea(cintura, 0.9, 0.6)}${inchiostro([[px - L, py - 31], [px - L - 6, py - 14], [px - L - 3, py + 14], [px - L, py + 31]], 2.6, 65)}${inchiostro([[px + L, py - 31], [px + L + 6, py - 14], [px + L + 3, py + 14], [px + L, py + 31]], 2.6, 66)}</g>`;

  return tavola({
    larghezza: 900,
    altezza: 890,
    corpo: `<g class="gira"><circle cx="${cx}" cy="${cy}" r="${R}" fill="currentColor" fill-opacity=".1"/><circle cx="${cx}" cy="${cy}" r="${R * 0.86}" fill="#0b3350" fill-opacity=".55"/>` +
      `${pieno(alte, 0.17)}${linea(alte, 1.25)}${pieno(fondo, 0.3)}${linea(basse, 0.8, 0.62)}${nervi}` +
      `<circle cx="${cx}" cy="${cy}" r="46" fill="#ffb066" fill-opacity=".16"/>${pieno(rosetta, 0.25)}${linea(rosetta, 1.4)}${inchiostro(cerchio(47, 50), 2.4, 5)}` +
      `${linea(strie, 0.8, 0.7)}${pieno(tacche)}${pieno(spine)}${inchiostro(cerchio(R * 0.862), 1.8, 7)}${inchiostro(cerchio(R), (t) => 3 + 2.6 * Math.max(0, Math.sin(t * TAU)), 8)}${linea(percorso(cerchio(R * 0.985)), 0.8, 0.6)}${punti(ombra, 0.7)}</g>${profilo}`,
  });
}
