import { test } from "node:test";
import assert from "node:assert/strict";
import { creaOstacoli, tocca } from "../src/scena/comune/ostacoli.mjs";

const riquadro = (left, top, width, height) => ({ left, top, width, height });
const voce = (corrente) => ({
  matches: (s) => s === ".sagola a", hasAttribute: () => corrente,
  getBoundingClientRect: () => riquadro(200, 100, 150, 44), querySelector: () => ({ getBoundingClientRect: () => riquadro(310, 106, 32, 32) }),
});

test("ostacoli: il nome della sagola conta solo per l'area corrente, chi non si vede no, e si rilegge a intervalli", () => {
  let ora = 0, letture = 0;
  const nascosto = { matches: () => false, hasAttribute: () => false, getBoundingClientRect: () => { letture++; return riquadro(0, 0, 0, 0); } };
  const leggi = creaOstacoli({ querySelectorAll: () => [voce(true), voce(false), nascosto] }, () => ora);
  const r = leggi();
  assert.deepEqual(r.map((x) => x.w), [162, 44]);
  assert.ok(tocca(r[0], { x: 210, y: 110, w: 10, h: 10 }) && !tocca(r[1], { x: 210, y: 110, w: 10, h: 10 }));
  leggi(); assert.equal(letture, 1);
  ora = 300; leggi(); assert.equal(letture, 2);
  assert.deepEqual(creaOstacoli(null)(), []);
});

test("ostacoli: quando cambia l'area corrente si rilegge subito, senza aspettare l'intervallo (M-03)", () => {
  let corrente = false;
  const a = { ...voce(false), hasAttribute: () => corrente }, leggi = creaOstacoli({ querySelectorAll: () => [a] }, () => 0);
  assert.equal(leggi()[0].w, 44);
  corrente = true;
  assert.equal(leggi()[0].w, 162);
});
