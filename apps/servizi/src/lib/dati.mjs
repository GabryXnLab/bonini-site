import dati from "../dati/sito.json" with { type: "json" };
import temi from "../dati/temi.json" with { type: "json" };
import { ACTION_MODULO, ERRORI_MODULO } from "./modulo-testi.mjs";

export const LINGUE = /** @type {const} */ (["it", "en"]);
export { dati, temi, ACTION_MODULO, ERRORI_MODULO };

export const TURNSTILE_CHIAVE = dati.sito.turnstileChiave;

export const ROTTE = {
  home: { it: "/it/", en: "/en/" },
  "a-distanza": { it: "/it/a-distanza/", en: "/en/remote/" },
  temi: { it: "/it/temi/", en: "/en/themes/" },
  moduli: { it: "/it/moduli/", en: "/en/modules/" },
  privacy: { it: "/it/privacy/", en: "/en/privacy/" },
};

/**
 * Restituisce i testi localizzati di sito.json per la lingua data.
 * @param {"it"|"en"} lingua
 */
export const t = (lingua) => dati.testi[lingua] ?? dati.testi.it;

/**
 * Restituisce l'URL relativo della pagina nella lingua richiesta.
 * @param {"it"|"en"} lingua
 * @param {"home"|"a-distanza"|"temi"|"moduli"|"privacy"|""} [pagina="home"]
 */
export const percorso = (lingua, pagina = "home") => {
  const chiave = pagina === "" ? "home" : pagina;
  const voce = ROTTE[chiave];
  if (!voce) return lingua === "en" ? `/en/${chiave}/` : `/it/${chiave}/`;
  return voce[lingua] ?? voce.it;
};

/**
 * Indirizzo pubblico sintetico (solo città e provincia presenti in sito.json).
 */
const a = dati.attivita;
export const indirizzoUna = [a.indirizzo.citta, `(${a.indirizzo.provincia})`]
  .filter(Boolean)
  .join(" ");
