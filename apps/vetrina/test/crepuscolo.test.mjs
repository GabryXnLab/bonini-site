import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Group, PerspectiveCamera, Vector3 } from "three";
import { creaBinario } from "skene";
import { attiva, disponi, luce, QUOTE, Z } from "../src/scena/crepuscolo/disposizione.mjs";
import { collegaEtichette } from "../src/scena/crepuscolo/etichette.mjs";
import crepuscolo from "../src/scena/crepuscolo/index.mjs";

const sb = JSON.parse(readFileSync(new URL("../../../storia/storyboard.json", import.meta.url)));
const tappa = sb.tappe.find((t) => t.id === "crepuscolo");
const prodotti = JSON.parse(readFileSync(new URL("../../../contenuti/prodotti.json", import.meta.url))).vetrina;
const forme = disponi(tappa);

test("sei forme, una per prodotto nell'ordine di prodotti.json#vetrina, y e z dello storyboard, lati alternati", () => {
  assert.deepEqual(forme.map((f) => f.id), prodotti.map((p) => p.id));
  forme.forEach((f, i) => { assert.equal(f.posizione.y, QUOTE[i]); assert.equal(f.posizione.z, Z); assert.equal(f.lato, i % 2 ? 1 : -1); });
  for (let i = 1; i < forme.length; i++) assert.ok(forme[i].fuoco > forme[i - 1].fuoco, "in primo piano una dopo l'altra");
});

test("crepuscolo-1: al fuoco di ogni forma una sola in primo piano, nella sua metà, alta 40-75 % del fotogramma", () => {
  const cam = new PerspectiveCamera(50, 16 / 9, 0.1, 500);
  const b = creaBinario(tappa.camera, (t) => -(Math.cos(Math.PI * t) - 1) / 2);
  for (const f of forme) {
    assert.equal(attiva(forme, f.fuoco), f.indice);
    b.applica(cam, f.fuoco); cam.updateMatrixWorld();
    const v = f.posizione.clone().project(cam);
    assert.ok(Math.sign(v.x) === f.lato && Math.abs(v.x) > 0.3 && Math.abs(v.x) < 0.7, `${f.id}: x ${v.x}`);
    const h = 2 / (2 * f.posizione.distanceTo(cam.position) * Math.tan((cam.fov * Math.PI) / 360));
    assert.ok(h > 0.4 && h < 0.75, `${f.id}: altezza ${h}`);
  }
  assert.notEqual(attiva(forme, 0.25), attiva(forme, 0.5), "crepuscolo-3: forme diverse a 0,25 e 0,5");
});

test("luce: da 0,6 a 0,15, raggi spenti dal punto 0,3 (crepuscolo-4)", () => {
  assert.equal(luce(0).intensita, 0.6);
  assert.ok(Math.abs(luce(1).intensita - 0.15) < 1e-9);
  assert.equal(luce(0.3).raggi, 0);
  assert.equal(luce(1).raggi, 0);
  assert.ok(luce(0.1).raggi > 0.9);
});

function documento() {
  const bottoni = prodotti.map((p) => {
    const attr = new Map(), stile = new Map();
    return { dataset: { forma: p.id }, style: { setProperty: (k, v) => stile.set(k, v) }, stile,
      setAttribute: (k, v) => attr.set(k, v), removeAttribute: (k) => attr.delete(k), hasAttribute: (k) => attr.has(k), attr };
  });
  return { bottoni, querySelectorAll: () => bottoni };
}

function contesto(doc) {
  globalThis.document = doc;
  return {
    scena: new Group(), camera: new PerspectiveCamera(50, 16 / 9, 0.1, 500), qualita: { livello: "medio" }, tappa,
    orologio: { tempo: 0, congelato: 0 },
    renderer: { getDrawingBufferSize: (v) => v.set(1280, 720), getSize: (v) => v.set(1280, 720) },
  };
}

test("modulo: hotspot per forma, una sola etichetta HTML accesa accanto alla forma in primo piano (crepuscolo-2)", async () => {
  const doc = documento();
  const m = crepuscolo();
  const ctx = contesto(doc);
  await m.carica(ctx);
  for (const f of forme) assert.equal(ctx.scena.getObjectByName(f.oggetto)?.userData.hotspot, f.id);
  const b = creaBinario(tappa.camera, (t) => -(Math.cos(Math.PI * t) - 1) / 2);
  b.applica(ctx.camera, 0.5);
  m.aggiorna(0.5, 0, ctx);
  const accesi = doc.bottoni.filter((x) => x.hasAttribute("data-attivo"));
  assert.deepEqual(accesi.map((x) => x.dataset.forma), [forme[m.stato.attiva].id]);
  const x = parseFloat(accesi[0].stile.get("--etichetta-x"));
  assert.ok(x > 0 && x < 1280, `etichetta dentro lo schermo: ${x}`);
  // le altre forme più scure (crepuscolo-1)
  const luci = m.stato.luci, ia = m.stato.attiva;
  luci.forEach((l, i) => { if (i !== ia) assert.ok(l < luci[ia] / 2, `forma ${i}: ${l} contro ${luci[ia]}`); });
  m.esci(ctx);
  assert.equal(doc.bottoni.filter((x) => x.hasAttribute("data-attivo")).length, 0, "fuori dalla tappa nessuna etichetta");
  let liberati = 0;
  ctx.scena.traverse((o) => { for (const x of [o.geometry, o.material].filter(Boolean)) x.addEventListener("dispose", () => liberati++); });
  m.libera(ctx);
  assert.ok(liberati >= 4, `dispose: ${liberati}`);
  assert.equal(ctx.scena.children.length, 0);
  delete globalThis.document;
});

test("modulo: a scroll e mouse fermi la scena resta viva (S2): rotazione, torsione d'onda, tempo negli shader", async () => {
  const m = crepuscolo();
  const ctx = contesto(null);
  await m.carica(ctx);
  ctx.orologio = { tempo: 0, congelato: null };
  m.aggiorna(0.5, 1 / 60, ctx);
  const n = ctx.scena.getObjectByName(`nastro-${forme[m.stato.attiva].id}`);
  const altra = ctx.scena.getObjectByName(`nastro-${forme[0].id}`);
  const r0 = n.rotation.z, a0 = altra.rotation.z;
  for (let i = 1; i <= 300; i++) { ctx.orologio.tempo = i / 60; m.aggiorna(0.5, 1 / 60, ctx); } // 5 s fermi
  const giro = n.rotation.z - r0;
  assert.ok(Math.abs(giro - (Math.PI * 2 * 5) / 20) < 0.15, `un giro ogni 20 s: ${giro} rad in 5 s`);
  assert.ok(Math.abs(altra.rotation.z - a0) < 0.01, "le forme lontane dal primo piano restano ferme");
  assert.equal(n.material.uniforms.uT.value, 5, "il tempo scorre negli shader (correnti, tremolii, filamenti)");
  m.libera(ctx);
});

test("difetto del giro 2: nessuna giunzione, i giri del nastro sono multipli di mezzo giro e la torsione di scroll è periodica", async () => {
  const { FAMIGLIA } = await import("../src/scena/crepuscolo/disposizione.mjs");
  for (const [id, f] of Object.entries(FAMIGLIA)) assert.equal((f.torsioni * 2) % 1, 0, `${id}: torsioni ${f.torsioni}`);
  const { FORMA } = await import("../src/scena/crepuscolo/shader.mjs");
  assert.match(FORMA.vertex, /uTorsione \* [0-9.]+ \* sin\(TAU \* u \* \d+\.\)/, "la torsione di scroll entra solo periodica in u");
});

test("difetto del fermo: l'ancora dei bottoni non ha transform (il bottone fixed seguirebbe lei, non il viewport)", () => {
  const pagina = ["../src/pages/racconto/index.astro", "../src/components/Racconto.astro", "../src/styles/racconto.css"].map((f) => readFileSync(new URL(f, import.meta.url), "utf8")).join("\n");
  const regola = /\.ancora\s*\{([^}]*)\}/.exec(pagina)?.[1] ?? "";
  assert.ok(regola && !/transform|filter|perspective|contain/.test(regola), regola);
});
