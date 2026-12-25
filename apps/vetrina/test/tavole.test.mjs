import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { LUOGHI, bottiglia, carta, conta, corrente } from "../src/illustrazioni/correnti.mjs";
import { SPECIE } from "../src/illustrazioni/specie.mjs";
import { FRASI_MISURE } from "../src/components/testi-tavole.mjs";
import { MAREA, marea } from "../src/components/marea.mjs";
import { SPESSORE, molle, profilo } from "../src/components/onda.mjs";

const leggi = (f) => JSON.parse(readFileSync(new URL(`../../../contenuti/${f}`, import.meta.url)));
const prodotti = leggi("prodotti.json").vetrina;

test("ogni prodotto ha la sua specie: disegno valido, ripetibile e sotto i 45 KB compressi", () => {
  assert.deepEqual(Object.keys(SPECIE).sort(), prodotti.map((p) => p.id).sort());
  for (const [id, s] of Object.entries(SPECIE)) {
    const svg = s.disegna();
    assert.ok(!/NaN|undefined|Infinity/.test(svg), id);
    assert.equal(svg, s.disegna(), `${id}: stesso disegno a ogni build`);
    assert.ok(svg.includes(`viewBox="0 0 ${s.misura.join(" ")}"`), `${id}: misura dichiarata`);
    assert.ok(gzipSync(svg).length < 45 * 1024, `${id}: ${gzipSync(svg).length} B`);
  }
  for (const d of [carta(), bottiglia(), corrente(1)]) assert.ok(!/NaN|undefined|Infinity/.test(d));
  assert.equal(conta(143).d.split("M").length - 1, 143, "un tratto per unità");
});

test("la frase di una misura usa solo numeri che stanno nella misura stessa", () => {
  const numeri = (t) => (t.replaceAll(/(\d)[ \u00a0](\d{3})/g, "$1$2").match(/\d+(?:[.,]\d+)?/g) ?? []).map((n) => n.replace(",", "."));
  for (const p of prodotti) for (const m of p.misure) for (const lingua of ["it", "en"]) {
    const veri = new Set(numeri(`${m.valore} ${m.descrizione[lingua]}`));
    assert.ok(FRASI_MISURE[m.id], `${m.id}: frase presente`);
    for (const n of numeri(FRASI_MISURE[m.id][lingua])) assert.ok(veri.has(n), `${m.id} (${lingua}): ${n} non è nella misura`);
  }
});

test("la carta segna ogni macchina, tranne la rete che è il cavo", () => {
  const senza = leggi("nomi-pubblici.json").macchine.map((m) => m.id).filter((id) => !LUOGHI[id]);
  assert.deepEqual(senza, ["rete-mesh"]);
});

test("marea: un giorno sconosciuto interrompe la linea, un guasto la abbassa", () => {
  assert.equal(marea("o".repeat(90)).length, 1);
  assert.equal(marea("n".repeat(90)).length, 0);
  assert.equal(marea(`${"o".repeat(40)}nn${"o".repeat(48)}`).length, 2);
  const y = (d) => Math.max(...[...d.matchAll(/ ([\d.]+)(?=C|$)/g)].map((m) => Number(m[1])));
  assert.ok(y(marea("oiooo")[0]) > y(marea("odooo")[0]) && y(marea("odooo")[0]) > y(marea("ooooo")[0]));
  assert.ok(y(marea("iiiii")[0]) < MAREA.H);
});

test("onda del bordo: le molle tornano a riposo e il bordo resta nella sua fascia", () => {
  const s = Array(22).fill(0);
  const v = Array(22).fill(0);
  v[8] = 4000;
  let massimo = 0;
  for (let i = 0; i < 1200; i++) {
    molle(s, v, 1 / 120);
    massimo = Math.max(massimo, ...s.map(Math.abs));
  }
  assert.ok(massimo > 10, "l'urto si vede");
  assert.ok(Math.max(...s.map(Math.abs)) < 0.5, "a riposo dopo dieci secondi");
  for (const x of profilo(s, 3)) assert.ok(x > 0 && x < SPESSORE);
});
