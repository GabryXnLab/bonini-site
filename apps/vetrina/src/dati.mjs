// Dati e percorsi delle cinque aree: solo da contenuti/ alla radice del repo (CLAUDE.md, vincolo 4).
import cvEn from "../../../contenuti/cv.en.json";
import cvIt from "../../../contenuti/cv.it.json";
import nomiPubblici from "../../../contenuti/nomi-pubblici.json";
import prodotti from "../../../contenuti/prodotti.json";

const CV = { en: cvEn, it: cvIt };

export const AREE = ["prodotti", "insight", "infrastruttura", "cv", "contatti"];

// Slug stabili nell'ordine esatto di cv.{it,en}.json#progetti (0..4)
/** Frasi di un testo: la prima fa da ruolo, la seconda da riga. */
export function frasi(testo) {
  return testo.match(/[^.!?]+[.!?]+(?=\s|$)/g)?.map((s) => s.trim()) ?? [testo];
}

export function percorsoArea(lingua, area, slug = null) {
  const pref = lingua === "it" ? "/it" : "/en";
  if (area === "prodotti") return `${pref}/open-source/`;
  if (area === "insight") return slug ? `${pref}/insight/${slug}/` : `${pref}/insight/`;
  if (area === "infrastruttura") return `${pref}/infrastruttura/`;
  if (area === "cv") return `${pref}/cv/`;
  if (area === "contatti") return `${pref}/contatti/`;
  return lingua === "it" ? "/it/" : "/en/";
}

export function datiShell(lingua) {
  const cv = CV[lingua];
  const [ruolo, riga] = frasi(cv.sintesi);
  return {
    lingua,
    cv,
    ruolo,
    riga,
    prodotti: prodotti.vetrina,
    macchine: nomiPubblici.macchine,
  };
}
