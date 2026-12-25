import { test } from "node:test";
import assert from "node:assert/strict";
import { adesso, avviaMisura, Conto, riepilogo } from "../src/scena/misura.mjs";

const finestra = (q) => ({ location: { href: `https://x.test/firma/${q}` }, performance: { now: () => 0 }, requestAnimationFrame: () => {} });

test("senza ?misura=1 non crea nulla", () => {
  assert.equal(avviaMisura({}, finestra("")), null);
});
test("con ?misura=1 crea il riquadro", () => {
  const figli = [];
  const doc = { createElement: () => ({ setAttribute() {}, style: {} }), body: { append: (e) => figli.push(e) }, querySelector: () => null };
  assert.ok(avviaMisura(doc, finestra("?misura=1")));
  assert.equal(figli.length, 1);
});

test("conto: scatti oltre 50 ms, media e livelli attraversati; la scheda nascosta non conta", () => {
  const c = new Conto();
  for (let i = 0; i < 99; i++) c.frame(16, "basso");
  c.frame(80, "medio"); c.frame(5000, "medio");
  assert.deepEqual([c.n, c.scatti, c.peggiore, c.fps, c.livelli], [100, 1, 80, 60, ["basso", "medio"]]);
  assert.equal(adesso(c, 60, "medio", true, null), "Livello: medio (a riposo)\nFps: 60\nScatti: 1\nCaricamento: in corso");
  assert.match(riepilogo(c, 4210), /Livelli: basso, medio\nFps medi: 60\nScatti: 1\nCaricamento: 4,2 s\nScatto peggiore: 80 ms/);
});
