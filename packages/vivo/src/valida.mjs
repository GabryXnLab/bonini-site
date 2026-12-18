import { readFileSync } from "node:fs";
import Ajv from "ajv";

export const LIMITI_BYTE = { stato: 16 * 1024, lento: 48 * 1024 };

const schema = JSON.parse(
  readFileSync(new URL("../schema/istantanea.schema.json", import.meta.url), "utf8"),
);
const ajv = new Ajv({ allErrors: true, strict: true, strictTypes: false, validateFormats: false });
const valida = ajv.compile(schema);

const arrotondata = (x) => x === null || Math.round(x * 10) / 10 === x;

/** Ritorna la lista degli errori (vuota se l'istantanea è valida). */
export function validaIstantanea(dati) {
  const errori = [];
  if (!valida(dati)) {
    for (const e of valida.errors) errori.push(`${e.instancePath || "/"} ${e.message}`);
    return errori;
  }
  for (const g of dati.stato.gruppi) {
    for (const [k, x] of Object.entries(g.disponibilita)) {
      if (!arrotondata(x)) errori.push(`/stato/gruppi/${g.id}/disponibilita/${k} non è a 0,1 %`);
    }
    if (g.su !== null && g.su > g.totale) errori.push(`/stato/gruppi/${g.id} su > totale`);
  }
  for (const i of dati.stato.incidenti) {
    if (i.chiuso_il < i.aperto_il) errori.push("/stato/incidenti chiuso_il precede aperto_il");
  }
  for (const k of ["stato", "lento"]) {
    const byte = Buffer.byteLength(JSON.stringify(dati[k]));
    if (byte > LIMITI_BYTE[k]) errori.push(`/${k} pesa ${byte} byte, limite ${LIMITI_BYTE[k]}`);
  }
  return errori;
}
