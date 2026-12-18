import { SITO } from "./sito.mjs";

export function slugArticolo(voce) {
  return String(voce.id).replace(/\.(md|mdx)$/i, "");
}

export function filtraArticoli(voci, { includiBozze = false } = {}) {
  return voci
    .filter((v) => includiBozze || !v.data.draft)
    .sort((a, b) => {
      const diff = b.data.data.getTime() - a.data.data.getTime();
      if (diff !== 0) return diff;
      return slugArticolo(a).localeCompare(slugArticolo(b));
    });
}

export function raccogliTag(voci) {
  const mappa = new Map();
  for (const v of voci) {
    for (const t of v.data.tag ?? []) {
      mappa.set(t, (mappa.get(t) ?? 0) + 1);
    }
  }
  return [...mappa.entries()]
    .map(([tag, conteggio]) => ({ tag, conteggio }))
    .sort((a, b) => b.conteggio - a.conteggio || a.tag.localeCompare(b.tag));
}

export function tempoLetturaMinuti(corpo = "") {
  const pulito = String(corpo)
    .replace(/```[\s\S]*?```/g, (blocco) => blocco.replace(/[^\w\s]/g, " "))
    .replace(/<[^>]+>/g, " ");
  const parole = pulito.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(parole / 220));
}

export function urlArticolo(slug) {
  return `/posts/${slug}/`;
}

export function urlTag(tag) {
  return `/tags/${encodeURIComponent(tag)}/`;
}

export function urlOgArticolo(slug) {
  return `/og/${slug}.png`;
}

export function urlAssoluto(percorso, sito = SITO) {
  return new URL(percorso, sito).href;
}

export function canonicalArticolo(voce, sito = SITO) {
  return voce.data.canonical ?? urlAssoluto(urlArticolo(slugArticolo(voce)), sito);
}

const FORMATTER_LUNGO = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "long",
  day: "numeric",
  timeZone: "UTC",
});

const FORMATTER_BREVE = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "2-digit",
  timeZone: "UTC",
});

export function formattaDataLunga(data) {
  return FORMATTER_LUNGO.format(data instanceof Date ? data : new Date(data));
}

export function formattaDataBreve(data) {
  return FORMATTER_BREVE.format(data instanceof Date ? data : new Date(data));
}

export function formattaDataIso(data) {
  const d = data instanceof Date ? data : new Date(data);
  return d.toISOString().slice(0, 10);
}

export function hostDiscussione(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}
