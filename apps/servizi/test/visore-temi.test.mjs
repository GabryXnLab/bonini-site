import { test } from "node:test";
import assert from "node:assert/strict";
import { temi } from "../src/lib/dati.mjs";
import {
  filtraTemi,
  formattaAnnuncio,
  risolviTemaIniziale,
  temaSuccessivo,
} from "../src/lib/visore-temi.mjs";

test("filtraTemi restituisce tutti gli 8 temi o il sottoinsieme di categoria", () => {
  const tutti = filtraTemi(temi.temi, "tutti");
  assert.equal(tutti.length, 8);

  const ospitalita = filtraTemi(temi.temi, "ospitalita");
  assert.deepEqual(ospitalita, ["cantina", "agriturismo", "ristorante"]);

  const vuoto = filtraTemi(temi.temi, "inesistente");
  assert.deepEqual(vuoto, []);
});

test("temaSuccessivo ruota circolarmente avanti e indietro", () => {
  const ids = ["cantina", "agriturismo", "ristorante"];
  assert.equal(temaSuccessivo(ids, "cantina", 1), "agriturismo");
  assert.equal(temaSuccessivo(ids, "ristorante", 1), "cantina");
  assert.equal(temaSuccessivo(ids, "cantina", -1), "ristorante");
});

test("risolviTemaIniziale e formattaAnnuncio gestiscono hash e template", () => {
  const ids = temi.temi.map((t) => t.id);
  assert.equal(risolviTemaIniziale(ids, "#officina"), "officina");
  assert.equal(risolviTemaIniziale(ids, "#sconosciuto"), "cantina");

  const testo = formattaAnnuncio("Tema attivo: {tema}, versione {modo}, vista {schermo}", {
    numero: "05",
    nome: "Officina & Ricambi",
    modoLabel: "Scuro",
    schermoLabel: "Telefono",
  });
  assert.equal(testo, "Tema attivo: 05 Officina & Ricambi, versione scuro, vista telefono");
});
