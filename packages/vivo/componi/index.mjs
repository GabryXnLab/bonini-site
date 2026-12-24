#!/usr/bin/env node
// Compositore dei dati vivi (handoff vetrina, DATI-VIVI.md): fonti → istantanea → valida → scansiona → KV.
//   componi [--chiave stato|lento|tutte] [--a-secco] [--kv locale|remoto] [--iris <file>] [--github <file>]
// --a-secco stampa l'istantanea intera su stdout e non scrive nulla (né KV né storia locale).
// Esce 1 se l'istantanea non è valida o lo scanner trova qualcosa: allora non scrive. 2 per un uso sbagliato.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { validaIstantanea } from "../src/valida.mjs";
import { clientGithub, leggiGithub, leggiIris, segreto } from "./fonti.mjs";
import { componiLento } from "./lento.mjs";
import { componiStato } from "./stato.mjs";
import { RADICE_SITO, cartellaStato, hashChiave, leggiJson, scansiona, scriviJson, scriviKv } from "./scrivi.mjs";

const ORG = "GabryXnLab";
const RINFRESCO_MS = 3_600_000;
const avviso = (m) => process.stderr.write(`componi: ${m}\n`);

const { values: opz } = parseArgs({
  options: {
    chiave: { type: "string", default: "tutte" },
    "a-secco": { type: "boolean", default: false },
    kv: { type: "string", default: "locale" },
    iris: { type: "string" },
    github: { type: "string" },
    ora: { type: "string" },
  },
});
if (!["stato", "lento", "tutte"].includes(opz.chiave) || !["locale", "remoto"].includes(opz.kv)) {
  avviso("uso: componi [--chiave stato|lento|tutte] [--a-secco] [--kv locale|remoto] [--iris <file>] [--github <file>]");
  process.exit(2);
}

const ora = opz.ora ? Date.parse(opz.ora) : Date.now();
const dir = cartellaStato();
const file = (n) => join(dir, `${n}.json`);
const contenuto = (n) => JSON.parse(readFileSync(join(RADICE_SITO, "contenuti", n), "utf8"));
const mappaGruppi = JSON.parse(readFileSync(new URL("./gruppi.json", import.meta.url), "utf8"));
const ultimo = leggiJson(file("ultimo"), {});

async function stato() {
  let pagina = null;
  try {
    pagina = await leggiIris({
      file: opz.iris,
      token: segreto("iris", "IRIS_TOKEN"),
      url: `http://127.0.0.1:8090/api/status-pages/${mappaGruppi.pagina}`,
    });
  } catch (e) {
    avviso(`Iris non letto, gruppi sconosciuti (${e.message})`);
  }
  const r = componiStato({
    pagina,
    mappa: mappaGruppi.gruppi,
    campioni: leggiJson(file("campioni"), []),
    giorni: leggiJson(file("giorni"), {}),
    ora,
  });
  if (r.ignorati) avviso(`${r.ignorati} gruppi di Iris fuori dalla mappa: non escono`);
  return r;
}

async function lento() {
  const catalogo = contenuto("prodotti.json");
  let github = null;
  try {
    github = opz.github
      ? JSON.parse(readFileSync(opz.github, "utf8"))
      : await leggiGithub({
          client: clientGithub(segreto("github", "GITHUB_TOKEN")),
          org: ORG,
          vetrina: catalogo.vetrina.map((p) => p.repo.split("/")[1]),
          ora,
        });
  } catch (e) {
    avviso(`GitHub non letto, prodotti e attività vuoti (${e.message})`);
  }
  return componiLento({ github, catalogo, registro: contenuto("registro.json"), ora });
}

const vuoleStato = opz.chiave !== "lento";
const vuoleLento = opz.chiave !== "stato";
// La chiave non richiesta viene dall'ultima scrittura; se non c'è, si compone (e si scrive) anche quella.
const rs = vuoleStato || !ultimo.stato ? await stato() : null;
const composte = { stato: rs !== null, lento: vuoleLento || !ultimo.lento };
const istantanea = {
  stato: rs ? rs.stato : ultimo.stato,
  lento: composte.lento ? await lento() : ultimo.lento,
};

const errori = validaIstantanea(istantanea);
if (errori.length) {
  avviso("istantanea NON valida, nulla scritto");
  for (const e of errori.slice(0, 20)) avviso(`  ${e}`);
  process.exit(1);
}
const testo = JSON.stringify(istantanea);
let occorrenze;
try {
  occorrenze = await scansiona(testo);
} catch (e) {
  avviso(`${e.message}, nulla scritto`);
  process.exit(1);
}
if (occorrenze) {
  avviso(`scanner: ${occorrenze} occorrenze di modelli vietati, nulla scritto`);
  process.exit(1);
}

if (opz["a-secco"]) {
  process.stdout.write(`${testo}\n`);
  process.exit(0);
}

if (opz.kv === "remoto") {
  const t = segreto("cloudflare-kv", "CLOUDFLARE_API_TOKEN");
  if (!t) {
    avviso("--kv remoto senza ~/secrets/vetrina/cloudflare-kv.env, nulla scritto");
    process.exit(1);
  }
  process.env.CLOUDFLARE_API_TOKEN = t;
  // Un token col solo permesso sul KV non può elencare gli account: wrangler vuole l'id esplicito.
  const conto = segreto("cloudflare-kv", "CLOUDFLARE_ACCOUNT_ID");
  if (conto) process.env.CLOUDFLARE_ACCOUNT_ID = conto;
}
// Si scrive solo se i dati cambiano (hash senza generato_il); dati fermi si riscrivono al più una volta
// l'ora, perché l'età mostrata dal sito resti vera: il tetto resta 288 scritture al giorno per `stato`.
const hash = leggiJson(file("hash"), {});
for (const k of ["stato", "lento"]) {
  if (!composte[k]) continue;
  const h = hashChiave(istantanea[k]);
  if (h === hash[k]?.h && ora - hash[k].t < RINFRESCO_MS) {
    avviso(`${k}: invariata, KV non toccato`);
    continue;
  }
  await scriviKv(k, JSON.stringify(istantanea[k]), opz.kv);
  hash[k] = { h, t: ora };
  avviso(`${k}: scritta in KV ${opz.kv}`);
}
scriviJson(file("hash"), hash);
scriviJson(file("ultimo"), istantanea);
if (rs) {
  scriviJson(file("campioni"), rs.campioni);
  scriviJson(file("giorni"), rs.giorni);
}
