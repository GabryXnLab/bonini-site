import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Group, PerspectiveCamera } from "three";
import { Puntatore } from "skene";
import ambiente, { FASCE, quote } from "../src/scena/ambiente/index.mjs";
import { formaDrago } from "../src/scena/ambiente/abissali.mjs";
import { creaBanco } from "../src/scena/ambiente/banco.mjs";
import { formaBalena } from "../src/scena/ambiente/balena.mjs";
import { formaManta } from "../src/scena/ambiente/manta.mjs";
import { formaPesce } from "../src/scena/ambiente/pesce.mjs";
import { formaSifonoforo } from "../src/scena/ambiente/sifonoforo.mjs";

const storyboard = JSON.parse(readFileSync(new URL("../../../storia/storyboard.json", import.meta.url)));
const quota = quote(storyboard);

function contesto(livello = "medio", congelato = 0) {
  const camera = new PerspectiveCamera(38, 16 / 9, 0.1, 500), puntatore = new Puntatore();
  puntatore.fissa();
  return {
    scena: new Group(), camera, qualita: { livello }, storyboard, puntatore, campo: { value: null },
    orologio: { tempo: (congelato ?? 0) / 1000, congelato }, renderer: { getDrawingBufferSize: (v) => v.set(1280, 720) },
  };
}
function vai(m, ctx, p, dt = 0) {
  ctx.camera.position.set(0, quota(p), 5); ctx.camera.lookAt(0, quota(p) - 1, -10); ctx.camera.updateMatrixWorld();
  m.aggiorna(p, dt, ctx);
}
const visibili = (ctx) => ctx.scena.children.filter((o) => o.visible);
const triangoli = (o) => (o.isMesh ? ((o.geometry.index ?? o.geometry.attributes.position).count / 3) * (o.geometry.instanceCount ?? 1) : 0);

test("la quota della camera viene dallo storyboard e scende da -4 a -63,5", () => {
  assert.ok(Math.abs(quota(0) + 4) < 0.01 && Math.abs(quota(1) + 63.5) < 0.01);
  assert.ok(quota(0.5) < -26 && quota(0.5) > -42);
});

for (const livello of ["basso", "medio", "alto"]) test(`budget ${livello}: mai oltre 8 draw call e 150k triangoli, a ogni progresso`, async () => {
  const m = ambiente(), ctx = contesto(livello);
  await m.carica(ctx);
  for (let i = 0; i <= 100; i++) {
    vai(m, ctx, i / 100);
    const v = visibili(ctx), t = v.reduce((s, o) => s + triangoli(o), 0);
    assert.ok(v.length <= 8, `${i / 100}: ${v.length} draw call`);
    assert.ok(t <= 150000, `${i / 100}: ${t} triangoli`);
  }
  m.libera(ctx);
});

test("ogni animale vive nella sua fascia e fuori non si disegna", async () => {
  const m = ambiente(), ctx = contesto();
  await m.carica(ctx);
  for (const [k, [a0, a1, b0, b1]] of Object.entries(FASCE)) {
    vai(m, ctx, (Math.max(a1, 0) + b0) / 2);
    assert.ok(m.stato.presenze[k] > 0.99, `${k} assente al centro della sua fascia`);
    for (const p of [a0 - 0.01, b1 + 0.01]) if (p > 0) { vai(m, ctx, p); assert.equal(m.stato.presenze[k], 0, `${k} a ${p}`); }
  }
  vai(m, ctx, 0.95);
  assert.equal(visibili(ctx).length, 3, "sul fondale restano neve e plancton");
  m.libera(ctx);
});

test("dal vivo un salto di scroll non fa comparire nulla a scatto; il secondo passaggio (dt 0) non cambia lo stato", async () => {
  const m = ambiente(), ctx = contesto("medio", null);
  await m.carica(ctx);
  vai(m, ctx, 0.95, 1 / 60);
  vai(m, ctx, 0.27, 1 / 60);
  const p = m.stato.presenze.balena, s = m.stato.traversata;
  assert.ok(p > 0 && p < 0.1, `presenza dopo un frame: ${p}`);
  vai(m, ctx, 0.27, 0);
  assert.equal(m.stato.presenze.balena, p);
  assert.equal(m.stato.traversata, s);
  for (let i = 0; i < 180; i++) vai(m, ctx, 0.27, 1 / 60);
  assert.ok(m.stato.presenze.balena > 0.95);
  m.libera(ctx);
});

test("dal vivo la balena non torna mai indietro, nemmeno risalendo", async () => {
  const m = ambiente(), ctx = contesto("medio", null);
  await m.carica(ctx);
  let prima = -1;
  for (let i = 0; i < 60; i++) { vai(m, ctx, 0.32 - i * 0.001, 1 / 60); assert.ok(m.stato.traversata >= prima); prima = m.stato.traversata; }
  m.libera(ctx);
});

const rotta = (t, o) => { o[0] = 8 * Math.sin(t * 0.1); o[1] = -5; o[2] = -14 + 4 * Math.sin(t * 0.2); };
const nuovoBanco = () => creaBanco({ n: 300, seme: 3, rotta, semiassi: [6, 2, 2.6], velocita: 1.1, lunghezza: 0.45, raggio: 3 });
const camera = () => { const c = new PerspectiveCamera(38, 16 / 9, 0.1, 500); c.position.set(0, -4.5, 5); c.lookAt(0, -5, -14); c.updateMatrixWorld(); return c; };
const punta = (...a) => { const p = new Puntatore(); p.fissa(...a); return p; };
/** Pesci entro 1 m dal raggio del puntatore. */
function sulRaggio(b, c, p) {
  const o = c.position, g = p.mondo(c, 1).sub(o);
  let n = 0;
  for (let i = 0; i < b.n; i++) {
    const x = b.pos[i * 4] - o.x, y = b.pos[i * 4 + 1] - o.y, z = b.pos[i * 4 + 2] - o.z, q = x * g.x + y * g.y + z * g.z;
    if (Math.hypot(x - g.x * q, y - g.y * q, z - g.z * q) < 1) n++;
  }
  return n;
}

test("banco: funzione del solo tempo, coerente e senza pesci uno sull'altro", () => {
  const a = nuovoBanco(), b = nuovoBanco(), c = camera(), puntatore = punta();
  b.aggiorna({ t: 3, camera: c, puntatore });
  a.aggiorna({ t: 12, camera: c, puntatore }); b.aggiorna({ t: 12, camera: c, puntatore });
  assert.deepEqual([...a.pos], [...b.pos]);
  const m = [0, 0, 0];
  for (let i = 0; i < a.n; i++) for (let k = 0; k < 3; k++) m[k] += a.dir[i * 4 + k] / a.n;
  assert.ok(Math.hypot(...m) > 0.75, `allineamento ${Math.hypot(...m)}`);
  let vicini = 0;
  for (let i = 0; i < a.n; i++) for (let j = 0; j < i; j++) if (Math.hypot(a.pos[i * 4] - a.pos[j * 4], a.pos[i * 4 + 1] - a.pos[j * 4 + 1], a.pos[i * 4 + 2] - a.pos[j * 4 + 2]) < 0.15) vicini++;
  assert.ok(vicini <= a.n * 0.03, `coppie sovrapposte: ${vicini}`);
});

test("banco: si apre attorno al puntatore e dal vivo ci arriva per gradi, poi si richiude", () => {
  const c = camera(), chiuso = nuovoBanco(), aperto = nuovoBanco(), vivo = nuovoBanco();
  chiuso.aggiorna({ t: 0, camera: c, puntatore: punta() });
  const o = chiuso.pos, g = { x: 0, y: 0, z: 0 };
  for (let i = 0; i < 300; i++) { g.x += o[i * 4] / 300; g.y += o[i * 4 + 1] / 300; g.z += o[i * 4 + 2] / 300; }
  const ndc = c.position.clone().set(g.x, g.y, g.z).project(c), p = punta(ndc.x, ndc.y, 1, 0);
  const prima = sulRaggio(chiuso, c, p);
  aperto.aggiorna({ t: 0, camera: c, puntatore: p });
  assert.ok(prima >= 10, `pesci sul raggio a banco chiuso: ${prima}`);
  assert.ok(sulRaggio(aperto, c, p) <= prima * 0.1, "il varco è vuoto");
  vivo.aggiorna({ t: 0, dt: 1 / 60, fermo: false, camera: c, puntatore: p });
  assert.ok(sulRaggio(vivo, c, p) > prima * 0.6, "in un frame non si apre a scatto");
  for (let i = 0; i < 180; i++) vivo.aggiorna({ t: 0, dt: 1 / 60, fermo: false, camera: c, puntatore: p });
  assert.ok(sulRaggio(vivo, c, p) <= prima * 0.15);
  const via = punta(-3, -3, 1, 0);
  for (let i = 0; i < 240; i++) vivo.aggiorna({ t: 0, dt: 1 / 60, fermo: false, camera: c, puntatore: via });
  assert.ok(sulRaggio(vivo, c, p) >= prima * 0.9, "si richiude");
});

test("forme: niente NaN, simmetriche sui fianchi e dentro la loro taglia", () => {
  for (const [nome, f] of Object.entries({ pesce: formaPesce(), manta: formaManta(), balena: formaBalena(), drago: formaDrago() })) {
    const g = f.geometria();
    for (const a of ["position", "normal"]) assert.ok(g.attributes[a].array.every(Number.isFinite), `${nome}: ${a}`);
    g.computeBoundingBox();
    assert.ok(Math.abs(g.boundingBox.max.x + g.boundingBox.min.x) < 0.01, `${nome}: asimmetrica`);
  }
  assert.ok(formaSifonoforo().attributes.normal.array.every(Number.isFinite));
});

test("libera: dispose di ogni geometria e materiale, scena vuota", async () => {
  const m = ambiente(), ctx = contesto();
  await m.carica(ctx);
  const attesi = new Set(ctx.scena.children.flatMap((o) => [o.geometry, o.material])), visti = new Set();
  for (const x of attesi) x.addEventListener("dispose", () => visti.add(x));
  m.libera(ctx);
  assert.equal(visti.size, attesi.size);
  assert.equal(ctx.scena.children.length, 0);
});
