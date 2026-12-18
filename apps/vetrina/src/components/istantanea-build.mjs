// Ripiego nel build dei dati vivi (DATI-VIVI.md): l'ultima istantanea valida entra come HTML statico, così la pagina
// dice qualcosa di vero anche senza JavaScript e senza API. Fonte, in ordine: VIVO_ISTANTANEA (un file), poi
// l'ultima scrittura del compositore (`ultimo.json` nella sua cartella di stato). Nessuna fonte: nessun ripiego.
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { validaIstantanea } from "./vivo.mjs";

export function fonteIstantanea(env = process.env) {
  if (env.VIVO_ISTANTANEA) return env.VIVO_ISTANTANEA;
  const dir = env.VIVO_STATO_DIR || join(env.XDG_STATE_HOME || join(homedir(), ".local/state"), "vetrina-dati");
  return join(dir, "ultimo.json");
}

let memo;
export function leggiIstantaneaBuild(env = process.env) {
  if (memo !== undefined && env === process.env) return memo;
  const file = fonteIstantanea(env);
  let dati = null;
  if (existsSync(file)) {
    try {
      dati = JSON.parse(readFileSync(file, "utf8"));
    } catch {
      dati = null;
    }
    if (!validaIstantanea(dati)) {
      console.warn(`vivo: istantanea del build non valida (${file}), nessun ripiego`);
      dati = null;
    }
  }
  if (env === process.env) memo = dati;
  return dati;
}
