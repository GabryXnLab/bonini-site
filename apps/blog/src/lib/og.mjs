import sharp from "sharp";
import { BLOG } from "./sito.mjs";

export const OG_LARGHEZZA = 1200;
export const OG_ALTEZZA = 630;

function escapeXml(valore) {
  return String(valore)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function troncaParola(testo, maxCaratteri) {
  if (testo.length <= maxCaratteri) return testo;
  const taglio = testo.slice(0, maxCaratteri - 1);
  const ultimoSpazio = taglio.lastIndexOf(" ");
  const pulito = ultimoSpazio > Math.floor(maxCaratteri * 0.5) ? taglio.slice(0, ultimoSpazio) : taglio;
  return `${pulito.replace(/[,.;:–—-]+$/, "").trimEnd()}…`;
}

export function avvolgiTesto(testo, maxCaratteri, maxRighe) {
  const parole = String(testo ?? "").trim().split(/\s+/).filter(Boolean);
  if (!parole.length) return [];
  const righe = [];
  let corrente = "";

  for (const parola of parole) {
    const candidata = corrente ? `${corrente} ${parola}` : parola;
    if (candidata.length <= maxCaratteri || !corrente) {
      corrente = candidata;
    } else {
      righe.push(corrente);
      corrente = parola;
      if (righe.length === maxRighe - 1) break;
    }
  }

  const rimanenti = parole.slice(righe.join(" ").split(/\s+/).filter(Boolean).length);
  if (righe.length < maxRighe && corrente) {
    righe.push(troncaParola(rimanenti.join(" "), maxCaratteri));
  } else if (righe.length === maxRighe) {
    const idx = maxRighe - 1;
    righe[idx] = troncaParola(righe[idx], maxCaratteri);
  }

  return righe;
}

export function costruisciSvgOg({
  titolo,
  descrizione = BLOG.descrizione,
  data = "",
  tag = [],
  etichetta = "ENGINEERING LOG",
  bozza = false,
}) {
  const righeTitolo = avvolgiTesto(titolo, 30, 3);
  const righeDescrizione = avvolgiTesto(descrizione, 64, 2);
  const dimTitolo = righeTitolo.length >= 3 ? 56 : 64;
  const interlineaTitolo = righeTitolo.length >= 3 ? 68 : 76;
  const yTitolo = 216;
  const yDescrizione = yTitolo + righeTitolo.length * interlineaTitolo + 18;

  const nodiTitolo = righeTitolo
    .map(
      (riga, i) =>
        `<text x="84" y="${yTitolo + i * interlineaTitolo}" font-family="Liberation Serif, DejaVu Serif, serif" font-size="${dimTitolo}" font-weight="500" fill="#ECF8FC">${escapeXml(riga)}</text>`,
    )
    .join("\n  ");

  const nodiDescrizione = righeDescrizione
    .map(
      (riga, i) =>
        `<text x="84" y="${yDescrizione + i * 36}" font-family="Lato, DejaVu Sans, sans-serif" font-size="24" fill="#B8D8E6">${escapeXml(riga)}</text>`,
    )
    .join("\n  ");

  const tagVisibili = (tag ?? []).slice(0, 3);
  let xTag = 84;
  const nodiTag = tagVisibili
    .map((t) => {
      const testo = `#${t}`;
      const larghezza = Math.max(56, Math.round(testo.length * 10.2 + 28));
      const blocco =
        `<rect x="${xTag}" y="534" width="${larghezza}" height="34" rx="8" fill="#061D2F" stroke="#7EE8FA" stroke-opacity="0.34" stroke-width="1"/>` +
        `<text x="${xTag + Math.round(larghezza / 2)}" y="556" text-anchor="middle" font-family="Geist Mono, DejaVu Sans Mono, monospace" font-size="16" fill="#A5F3FC">${escapeXml(testo)}</text>`;
      xTag += larghezza + 12;
      return blocco;
    })
    .join("\n  ");

  const nodoBozza = bozza
    ? `<rect x="978" y="64" width="138" height="32" rx="16" fill="#3B2908" stroke="#FBBF24" stroke-width="1.2"/>
  <text x="1047" y="85" text-anchor="middle" font-family="Geist Mono, DejaVu Sans Mono, monospace" font-size="14" fill="#FBBF24">DEV DRAFT</text>`
    : "";

  const metaDestra = data ? `${escapeXml(data)}  ·  blog.bonini.metisnet.dev` : "blog.bonini.metisnet.dev";

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${OG_LARGHEZZA}" height="${OG_ALTEZZA}" viewBox="0 0 ${OG_LARGHEZZA} ${OG_ALTEZZA}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0.15" y2="1">
      <stop offset="0%" stop-color="#0B3348"/>
      <stop offset="38%" stop-color="#041524"/>
      <stop offset="100%" stop-color="#020812"/>
    </linearGradient>
    <radialGradient id="glowCyan" cx="0.18" cy="0.08" r="0.58">
      <stop offset="0%" stop-color="#22D3EE" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="#22D3EE" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glowViolet" cx="0.9" cy="0.72" r="0.48">
      <stop offset="0%" stop-color="#8B5CF6" stop-opacity="0.18"/>
      <stop offset="100%" stop-color="#8B5CF6" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="rimTop" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#7EE8FA" stop-opacity="0"/>
      <stop offset="28%" stop-color="#7EE8FA" stop-opacity="0.85"/>
      <stop offset="68%" stop-color="#A78BFA" stop-opacity="0.75"/>
      <stop offset="100%" stop-color="#A78BFA" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="rimWarm" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#FFD599" stop-opacity="0.55"/>
      <stop offset="55%" stop-color="#7EE8FA" stop-opacity="0.24"/>
      <stop offset="100%" stop-color="#7EE8FA" stop-opacity="0"/>
    </linearGradient>
  </defs>

  <rect width="${OG_LARGHEZZA}" height="${OG_ALTEZZA}" fill="url(#bg)"/>
  <rect width="${OG_LARGHEZZA}" height="${OG_ALTEZZA}" fill="url(#glowCyan)"/>
  <rect width="${OG_LARGHEZZA}" height="${OG_ALTEZZA}" fill="url(#glowViolet)"/>

  <!-- Linee batimetriche leggere sul margine destro -->
  <path d="M 760 0 C 830 140, 1020 190, 1200 230" fill="none" stroke="#7EE8FA" stroke-opacity="0.14" stroke-width="1.2"/>
  <path d="M 850 0 C 910 175, 1060 250, 1200 300" fill="none" stroke="#A78BFA" stroke-opacity="0.14" stroke-width="1.2"/>
  <path d="M 940 0 C 990 215, 1105 315, 1200 375" fill="none" stroke="#7EE8FA" stroke-opacity="0.1" stroke-width="1"/>
  <path d="M 680 630 C 820 530, 990 485, 1200 455" fill="none" stroke="#FFD599" stroke-opacity="0.14" stroke-width="1.1"/>

  <!-- Filetto superiore bioluminescente -->
  <rect x="0" y="0" width="${OG_LARGHEZZA}" height="4" fill="url(#rimTop)"/>

  <!-- Testata marchio -->
  <circle cx="92" cy="80" r="6" fill="#7EE8FA"/>
  <circle cx="92" cy="80" r="14" fill="#22D3EE" fill-opacity="0.22"/>
  <text x="118" y="88" font-family="Liberation Serif, DejaVu Serif, serif" font-size="30" fill="#ECF8FC">${escapeXml(BLOG.autore)}</text>
  <text x="84" y="138" font-family="Geist Mono, DejaVu Sans Mono, monospace" font-size="16" letter-spacing="2.2" fill="#7EE8FA">${escapeXml(etichetta)}</text>
  ${nodoBozza}

  <!-- Titolo e sintesi -->
  ${nodiTitolo}
  ${nodiDescrizione}

  <!-- Chiusura calda e metadati -->
  <rect x="84" y="502" width="1032" height="1.5" fill="url(#rimWarm)"/>
  ${nodiTag}
  <text x="1116" y="556" text-anchor="end" font-family="Geist Mono, DejaVu Sans Mono, monospace" font-size="18" fill="#8CB1C3">${metaDestra}</text>
</svg>`;
}

export async function renderizzaPngOg(opzioni) {
  const svg = costruisciSvgOg(opzioni);
  const buffer = await sharp(Buffer.from(svg))
    .resize(OG_LARGHEZZA, OG_ALTEZZA)
    .png({ compressionLevel: 9 })
    .toBuffer();
  return new Uint8Array(buffer);
}
