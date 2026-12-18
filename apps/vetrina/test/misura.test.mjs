import { test } from "node:test";
import assert from "node:assert/strict";
import { avviaMisura } from "../src/scena/misura.mjs";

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
