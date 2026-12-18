import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { validaIstantanea, LIMITI_BYTE } from "../src/valida.mjs";

const dir = new URL("../demo/", import.meta.url);
const demo = readdirSync(dir).filter((f) => f.endsWith(".json")).sort();
const carica = (f) => JSON.parse(readFileSync(new URL(f, dir), "utf8"));

test("ci sono le cinque demo attese", () => {
  assert.deepEqual(demo, ["fresca.json", "incidente-chiuso.json", "parziale.json", "sconosciuta.json", "vecchia.json"]);
});

for (const f of demo) {
  test(`demo ${f} valida e nei limiti di dimensione`, () => {
    const d = carica(f);
    assert.deepEqual(validaIstantanea(d), []);
    assert.ok(Buffer.byteLength(JSON.stringify(d.stato)) <= LIMITI_BYTE.stato);
    assert.ok(Buffer.byteLength(JSON.stringify(d.lento)) <= LIMITI_BYTE.lento);
  });
}

const rifiuta = (nome, muta, atteso) =>
  test(`rifiuta: ${nome}`, () => {
    const d = carica("fresca.json");
    muta(d);
    const e = validaIstantanea(d);
    assert.ok(e.length > 0, "doveva essere rifiutata");
    if (atteso) assert.match(e.join("\n"), atteso);
  });

rifiuta("chiave extra in stato", (d) => { d.stato.versione_server = "1.0"; });
rifiuta("chiave extra in un gruppo", (d) => { d.stato.gruppi[0].container = "x"; });
rifiuta("stato fuori enum", (d) => { d.stato.gruppi[0].stato = "ok"; });
rifiuta("ritardo sotto 15 minuti", (d) => { d.stato.ritardo_min = 5; });
rifiuta("generato_il non arrotondato a 5 min", (d) => { d.stato.generato_il = "2026-12-13T10:17:00Z"; });
rifiuta("id non conforme", (d) => { d.stato.gruppi[0].id = "Servizi_Web"; });
rifiuta("giorni90 di lunghezza errata", (d) => { d.stato.gruppi[0].giorni90 = "o".repeat(89); });
rifiuta("disponibilità non a 0,1 %", (d) => { d.stato.gruppi[0].disponibilita.g7 = 99.95; }, /0,1/);
rifiuta("incidente aperto (senza chiuso_il)", (d) => {
  d.stato.incidenti = [{ titolo: { en: "x", it: "y" }, aperto_il: "2026-12-01" }];
});
rifiuta("data con ora fuori da generato_il", (d) => { d.lento.ora[0].data = "2026-12-10T08:30:00Z"; });
rifiuta("stelle sotto 10", (d) => { d.lento.prodotti[0].stelle = 3; });
rifiuta("misura senza esito", (d) => { delete d.lento.prodotti[0].misure[0].esito; });
rifiuta("fonte non https", (d) => { d.lento.prodotti[0].misure[0].fonte = "http://example.org/x"; });
rifiuta("stringa oltre maxLength", (d) => { d.lento.prodotti[0].descrizione = "x".repeat(201); });
rifiuta("lento oltre 48 KB", (d) => {
  d.lento.ora = Array.from({ length: 10 }, () => d.lento.ora[0]);
  d.lento.prodotti = Array.from({ length: 30 }, (_, i) => ({ ...d.lento.prodotti[0], id: `p${i}`, descrizione: "x".repeat(200),
    misure: Array.from({ length: 12 }, (_, j) => ({ ...d.lento.prodotti[0].misure[0], id: `m${j}`, fonte: "https://example.org/" + "a".repeat(170) })) }));
}, /pesa/);

test("i tipi generati sono aggiornati rispetto allo schema", async () => {
  const { compile } = await import("json-schema-to-typescript");
  const schema = JSON.parse(readFileSync(new URL("../schema/istantanea.schema.json", import.meta.url), "utf8"));
  const ts = await compile(schema, "Istantanea", {
    bannerComment: "/* Generato da schema/istantanea.schema.json con `pnpm --filter vivo genera`. Non modificare. */",
    additionalProperties: false, ignoreMinAndMaxItems: true, format: false,
  });
  assert.equal(readFileSync(new URL("../src/tipi.d.ts", import.meta.url), "utf8"), ts);
});
