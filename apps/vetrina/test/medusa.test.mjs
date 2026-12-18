import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Group, PerspectiveCamera } from "three";
import { creaDinamica, impulso, N_STORIA, RITMO_MAX } from "../src/scena/medusa/dinamica.mjs";
import medusa from "../src/scena/medusa/index.mjs";

const sb = JSON.parse(readFileSync(new URL("../../../storia/storyboard.json", import.meta.url)));
const tappa = sb.tappe.find((t) => t.firma);

test("la tappa firma dello storyboard è la medusa", () => assert.equal(tappa.id, "medusa"));

test("impulso: chiusura e riapertura fra 0 e 1, riposo a 0", () => {
  for (let f = 0; f < 2; f += 0.01) { const c = impulso(f); assert.ok(c >= 0 && c <= 1.000001, `${f}: ${c}`); }
  assert.ok(impulso(0) < 0.01 && impulso(0.999) < 0.01);
});

test("banco: stesso progresso e tempo → stessa storia (fotogrammi deterministici)", () => {
  const a = creaDinamica().fissa(0.75, 0), b = creaDinamica().fissa(0.75, 0);
  assert.deepEqual([...a.storiaC], [...b.storiaC]);
  assert.deepEqual([...a.storiaL], [...b.storiaL]);
});

test("onda di luce localizzata: al punto 0.75 accende una parte dei filamenti, non tutti", () => {
  const s = creaDinamica().fissa(0.75, 0);
  const accesi = [...s.storiaL].filter((x) => x > 0.3).length;
  assert.ok(accesi > 0 && accesi < N_STORIA / 3, `campioni accesi ${accesi} su ${N_STORIA}`);
});

test("a scroll fermo la medusa resta viva (S2): la contrazione continua a cambiare", () => {
  const s = creaDinamica();
  for (let i = 0; i < 60; i++) s.avanza(i / 120, 1 / 60); // mezzo secondo di scroll
  const valori = new Set();
  for (let i = 0; i < 600; i++) { s.avanza(0.5, 1 / 60); if (i % 60 === 0) valori.add(s.contrazione.toFixed(4)); } // 10 s fermi
  assert.ok(valori.size >= 5, `contrazioni diverse in 10 s fermi: ${valori.size}`);
  assert.ok(s.energia < 0.1, "a riposo l'ampiezza torna bassa");
});

test("ritmo con un tetto: uno scroll violento non supera 1,6 contrazioni al secondo", () => {
  const s = creaDinamica();
  for (let i = 0; i <= 60; i++) s.avanza(i / 60, 1 / 60); // tutta la tappa in un secondo
  assert.ok(s.fase <= RITMO_MAX + 0.01, `fase ${s.fase}`); // più il primo passo a riposo
});

test("salto di scroll: i filamenti non si stirano oltre 1,2 m", () => {
  const s = creaDinamica();
  for (let i = 0; i < 30; i++) s.avanza(0, 1 / 60, -30);
  s.avanza(1, 1 / 60, -42);
  assert.ok([...s.storiaY].every((y) => Math.abs(y) <= 1.2 + 1e-6));
});

function contesto(livello = "medio") {
  return {
    scena: new Group(), camera: new PerspectiveCamera(50, 16 / 9, 0.1, 500), qualita: { livello }, tappa,
    orologio: { tempo: 0, congelato: 0 }, renderer: { getDrawingBufferSize: (v) => v.set(1280, 720) },
  };
}

test("modulo: carica, aggiorna, sagoma del clic, libera fa dispose di tutto", async () => {
  const m = medusa();
  const ctx = contesto();
  await m.carica(ctx);
  const sagoma = ctx.scena.getObjectByName("campana-medusa");
  assert.equal(sagoma?.userData.hotspot, "metodo");
  m.entra(ctx);
  m.aggiorna(0.5, 0, ctx);
  const g = ctx.scena.getObjectByName("medusa");
  assert.ok(g.position.y < -30 && g.position.y > -40, `quota ${g.position.y}`);
  let liberati = 0;
  ctx.scena.traverse((o) => {
    for (const x of [o.geometry, o.material].filter(Boolean)) x.addEventListener("dispose", () => liberati++);
  });
  m.esci(ctx);
  m.libera(ctx);
  assert.ok(liberati >= 6, `dispose ricevuti: ${liberati}`);
  assert.equal(ctx.scena.children.length, 0);
});

test("modulo: a progresso fermo il tempo muove ancora la medusa (S2)", async () => {
  const m = medusa();
  const ctx = contesto();
  await m.carica(ctx);
  ctx.orologio = { tempo: 0, congelato: null };
  m.aggiorna(0.5, 1 / 60, ctx);
  const g = ctx.scena.getObjectByName("medusa");
  const prima = g.position.clone(), rot = g.rotation.y;
  ctx.orologio.tempo = 3;
  m.aggiorna(0.5, 1 / 60, ctx);
  assert.ok(g.position.distanceTo(prima) > 0.01 || Math.abs(g.rotation.y - rot) > 0.05);
  m.libera(ctx);
});
