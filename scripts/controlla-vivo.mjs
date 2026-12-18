#!/usr/bin/env node
// Controlli 1-5 di DATI-VIVI.md su un'istantanea (file o `-` per stdin):
// 1 schema chiuso, 2 scanner dei modelli vietati (solo conteggi), 3 elenco inverso (ogni repo è pubblico
// davvero e non escluso, ogni gruppo sta nella mappa), 4 dimensioni, 5 nessuna data sotto il giorno fuori
// da generato_il, nessun incidente aperto o futuro. --offline salta la parte di rete del controllo 3.
// Uso: node scripts/controlla-vivo.mjs [--offline] <file.json|->   (esce 1 al primo controllo rosso)
import { readFileSync } from "node:fs";
import { validaIstantanea } from "../packages/vivo/src/valida.mjs";
import { scansiona } from "../packages/vivo/componi/scrivi.mjs";

const args = process.argv.slice(2);
const offline = args.includes("--offline");
const file = args.find((a) => a !== "--offline");
if (!file) {
  console.error("uso: controlla-vivo.mjs [--offline] <file.json|->");
  process.exit(2);
}
const testo = readFileSync(file === "-" ? 0 : file, "utf8");
const rossi = [];
const d = JSON.parse(testo);

for (const e of validaIstantanea(d)) rossi.push(`1/4 ${e}`); // lo schema include le dimensioni (LIMITI_BYTE)

const n = await scansiona(testo);
if (n) rossi.push(`2 scanner: ${n} occorrenze`);

if (!rossi.length) {
  const mappa = JSON.parse(readFileSync(new URL("../packages/vivo/componi/gruppi.json", import.meta.url), "utf8"));
  const ids = new Set(Object.values(mappa.gruppi).map((g) => g.id));
  for (const g of d.stato.gruppi) if (!ids.has(g.id)) rossi.push(`3 gruppo ${g.id} senza etichetta nella mappa`);
  const catalogo = JSON.parse(readFileSync(new URL("../contenuti/prodotti.json", import.meta.url), "utf8"));
  const esclusi = new Set(catalogo.esclusi);
  for (const p of d.lento.prodotti) if (esclusi.has(p.repo.split("/")[1])) rossi.push(`3 ${p.repo} è fra gli esclusi`);
  if (!offline) {
    // Richiesta anonima alla pagina web (non all'API: la sua quota anonima è 60 l'ora), quattro per volta:
    // se risponde 200 il repo è pubblico davvero.
    const coda = d.lento.prodotti.map((p) => p.repo);
    const prova = async () => {
      for (let repo; (repo = coda.shift()); ) {
        const r = await fetch(`https://github.com/${repo}`, {
          method: "HEAD",
          redirect: "manual",
          headers: { "user-agent": "Mozilla/5.0" },
          signal: AbortSignal.timeout(20_000),
        });
        if (r.status !== 200) rossi.push(`3 ${repo} risponde ${r.status} senza credenziali`);
      }
    };
    await Promise.all([prova(), prova(), prova(), prova()]);
  }

  // 5: le sole stringhe con l'ora sono generato_il (arrotondate dallo schema).
  const conOra = /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
  const cammina = (x, via) => {
    if (typeof x === "string" && conOra.test(x) && !via.endsWith("/generato_il")) rossi.push(`5 ora sotto il giorno in ${via}`);
    else if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) cammina(v, `${via}/${k}`);
  };
  cammina(d, "");
  const oggi = new Date().toISOString().slice(0, 10);
  for (const i of d.stato.incidenti) if (!i.chiuso_il || i.chiuso_il > oggi) rossi.push("5 incidente aperto o chiuso nel futuro");
}

if (rossi.length) {
  for (const r of rossi.slice(0, 20)) console.error(`✗ ${r}`);
  process.exit(1);
}
console.log(`istantanea: controlli 1-5 verdi${offline ? " (3 senza rete)" : ""}`);
