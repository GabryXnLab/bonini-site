import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { posti, sulFilo } from "../src/scena/sagola.mjs";

const leggi = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");
const STRETTO = "(max-width: 760px), (max-height: 480px)";

test("M-01: il telefono coricato prende l'impianto stretto in tutti i fogli e nel gesto dei pannelli", () => {
  // caricamento.css resta fuori: la sua soglia sposta la spirale per lo schermo alto, coricato vale quella del largo
  for (const f of ["styles/vetrina.css", "styles/pannelli.css", "styles/racconto.css", "styles/pagine-interne.css"]) {
    const testo = leggi(f);
    assert.ok(testo.includes(STRETTO), f);
    assert.ok(!/@media \(max-width: 760px\) \{/.test(testo), `${f}: soglia sulla sola larghezza`);
  }
  assert.ok(leggi("components/onda.mjs").includes(`matchMedia("${STRETTO}")`));
});

const QUOTE = [0.25, 0.5, 0.735, 0.9, 1];
test("M-02: sulla sagola due bersagli da 44 px non si coprono, e dove c'è posto nessuno si sposta", () => {
  for (const alto of [200, 294, 444, 600]) {
    const y = posti(QUOTE, alto).map((q) => q * alto);
    for (let i = 1; i < y.length; i++) assert.ok(y[i] - y[i - 1] >= 43.99, `${alto}: ${y}`);
    assert.ok(y[0] >= 0);
  }
  assert.deepEqual(posti(QUOTE, 536), QUOTE, "1280x720 non cambia");
  const p = posti(QUOTE, 294);
  QUOTE.forEach((q, i) => assert.ok(Math.abs(sulFilo(q, QUOTE, p) - p[i]) < 1e-9, "il lume passa davanti all'organismo"));
  for (const x of [0, 0.1, 0.6, 0.95, 1]) assert.ok(Math.abs(sulFilo(x, QUOTE, QUOTE) - x) < 1e-9);
});
