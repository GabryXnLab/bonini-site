import { test } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { validaIstantanea } from "../../src/valida.mjs";
import { componiStato, statoGruppo, RITARDO_MIN } from "../stato.mjs";
import { componiLento, settimanaIso, numero, esitoCi } from "../lento.mjs";
import { hashChiave } from "../scrivi.mjs";

const dati = (f) => JSON.parse(readFileSync(new URL(`./dati/${f}`, import.meta.url), "utf8"));
const MAPPA = JSON.parse(readFileSync(new URL("../gruppi.json", import.meta.url), "utf8")).gruppi;
const ORA = Date.parse("2026-12-15T12:02:30Z");
const MIN = 60_000;
const catalogo = {
  vetrina: [{ id: "kagami", repo: "GabryXnLab/kagami", misure: [
    { id: "altezza", valore: "16 383", unita: "px", fonte: "https://example.org/a", misurato_il: "2026-12-13", esito: "ok" },
    { id: "parola", valore: "molto", unita: "", fonte: "https://example.org/b", misurato_il: "2026-12-13", esito: "ok" },
  ] }],
  esclusi: ["oauth-pages"],
};
const registro = [{ data: "2026-12-15", testo: { en: "now", it: "ora" } }];

/** Due passaggi a 20 minuti di distanza: il primo campione diventa pubblicabile al secondo. */
function dueGiri(pagina) {
  const primo = componiStato({ pagina, mappa: MAPPA, ora: ORA - 20 * MIN });
  return componiStato({ pagina, mappa: MAPPA, campioni: primo.campioni, giorni: primo.giorni, ora: ORA });
}

test("stato: senza campioni vecchi di 15 minuti tutto è sconosciuto (ritardo)", () => {
  const { stato } = componiStato({ pagina: dati("iris.json"), mappa: MAPPA, ora: ORA });
  assert.equal(stato.ritardo_min, RITARDO_MIN);
  assert.ok(stato.gruppi.every((g) => g.stato === "sconosciuto" && g.su === null));
  assert.equal(stato.generato_il, "2026-12-15T12:00:00Z");
});

test("stato: gruppi della mappa, aggregati, disponibilità a 0,1 %, nessun check singolo", () => {
  const { stato, ignorati } = dueGiri(dati("iris.json"));
  assert.equal(ignorati, 2, "i gruppi ergon e Posta non sono nella mappa");
  const per = Object.fromEntries(stato.gruppi.map((g) => [g.id, g]));
  assert.deepEqual(Object.keys(per), ["siti", "servizi-web"]);
  assert.equal(per.siti.stato, "operativo");
  assert.deepEqual([per.siti.su, per.siti.totale], [2, 2]);
  assert.deepEqual(per.siti.disponibilita, { g7: 99.9, g30: 99.9, g90: null });
  assert.equal(per["servizi-web"].stato, "degradato");
  assert.equal(per.siti.giorni90.length, 90);
  assert.equal(per.siti.giorni90.at(-1), "o");
  assert.equal(per["servizi-web"].giorni90.at(-1), "d");
  const testo = JSON.stringify(stato);
  for (const vietato of ["Sito di un cliente", "ergon", "causa tecnica", "Ancora aperto", "label", "blog\"", "Posta"])
    assert.ok(!testo.includes(vietato), vietato);
});

test("stato: incidenti solo chiusi, date al giorno", () => {
  const { stato } = dueGiri(dati("iris.json"));
  assert.deepEqual(stato.incidenti, [
    { titolo: { en: "Sito lento", it: "Sito lento" }, aperto_il: "2025-12-12", chiuso_il: "2025-12-12" },
  ]);
});

test("stato: Iris non letto per oltre due ore → sconosciuto", () => {
  const giro = dueGiri(dati("iris.json"));
  const dopo = componiStato({ pagina: null, mappa: MAPPA, campioni: giro.campioni, giorni: giro.giorni, ora: ORA + 3 * 60 * MIN });
  assert.ok(dopo.stato.gruppi.every((g) => g.stato === "sconosciuto"));
  assert.equal(dopo.stato.gruppi[0].giorni90.at(-1), "o", "la storia del giorno resta");
});

test("statoGruppo: tutti giù = interrotto, nessun check o nessun esito = sconosciuto", () => {
  assert.equal(statoGruppo([{ state: "down" }, { state: "down" }]).stato, "interrotto");
  assert.deepEqual(statoGruppo([{ state: "unknown" }]), { stato: "sconosciuto", su: null, totale: 1 });
  assert.deepEqual(statoGruppo([]), { stato: "sconosciuto", su: null, totale: 0 });
});

test("settimane ISO ai confini d'anno", () => {
  for (const [g, s] of [["2026-12-15", "2026-W51"], ["2027-01-03", "2026-W53"], ["2027-01-04", "2027-W01"], ["2024-12-30", "2025-W01"]])
    assert.equal(settimanaIso(g), s);
});

test("lento: filtri dei repo, stelle da 10, CI, misure, attività con 48 ore di ritardo", () => {
  const l = componiLento({ github: dati("github.json"), catalogo, registro, ora: ORA });
  assert.deepEqual(l.prodotti.map((p) => p.repo), ["GabryXnLab/kagami", "GabryXnLab/build-kit"]);
  const [k, b] = l.prodotti;
  assert.equal(k.in_vetrina, true);
  assert.equal(k.stelle, 12);
  assert.equal(b.stelle, null);
  assert.deepEqual(k.ci, { esito_30g: "rosso" });
  assert.equal(b.ci, null);
  assert.deepEqual(k.ultimo_rilascio, { tag: "v1.1.2", data: "2026-11-19" });
  assert.deepEqual(k.misure.map((m) => [m.valore, m.esito]), [[16383, "ok"], [null, "non_misurato"]]);
  assert.deepEqual(l.attivita.settimane, [{ settimana: "2026-W49", contributi: 1 }, { settimana: "2026-W50", contributi: 15 }]);
  assert.deepEqual(validaIstantanea({ stato: dueGiri(dati("iris.json")).stato, lento: l }), []);
});

test("lento: GitHub non letto → prodotti e attività vuoti, registro presente", () => {
  const l = componiLento({ github: null, catalogo, registro, ora: ORA });
  assert.deepEqual([l.prodotti, l.attivita.settimane, l.ora.length], [[], [], 1]);
});

test("numero ed esitoCi", () => {
  assert.equal(numero("1,5"), 1.5);
  assert.equal(numero("abc"), null);
  assert.equal(esitoCi([]), null);
  assert.deepEqual(esitoCi(null), { esito_30g: "sconosciuto" });
  assert.deepEqual(esitoCi(["success", "failure"]), { esito_30g: "instabile" });
});

test("hash: generato_il non conta, i dati sì", () => {
  const a = { v: 1, generato_il: "2026-12-15T12:00:00Z", x: 1 };
  assert.equal(hashChiave(a), hashChiave({ ...a, generato_il: "2026-12-15T12:05:00Z" }));
  assert.notEqual(hashChiave(a), hashChiave({ ...a, x: 2 }));
});

const esegui = promisify(execFile);
const CLI = fileURLToPath(new URL("../index.mjs", import.meta.url));
const dir = (f) => fileURLToPath(new URL(`./dati/${f}`, import.meta.url));

test("CLI --a-secco: istantanea valida su stdout, nessuna scrittura", async () => {
  const stato = mkdtempSync(join(tmpdir(), "vivo-"));
  const { stdout } = await esegui("node", [CLI, "--a-secco", "--iris", dir("iris.json"), "--github", dir("github.json")], {
    env: { ...process.env, VIVO_STATO_DIR: stato },
  });
  assert.deepEqual(validaIstantanea(JSON.parse(stdout)), []);
  assert.ok(!existsSync(join(stato, "ultimo.json")), "a secco non scrive la storia");
});

test("CLI: istantanea non valida → esce 1 e non scrive", async () => {
  const stato = mkdtempSync(join(tmpdir(), "vivo-"));
  const g = dati("github.json");
  g.repos[0].rilascio.tag = "";
  const f = join(stato, "g.json");
  writeFileSync(f, JSON.stringify(g));
  await assert.rejects(
    esegui("node", [CLI, "--iris", dir("iris.json"), "--github", f], { env: { ...process.env, VIVO_STATO_DIR: stato } }),
    (e) => e.code === 1 && /NON valida/.test(e.stderr),
  );
  assert.ok(!existsSync(join(stato, "hash.json")));
});
