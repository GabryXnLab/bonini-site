import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DoubleSide, Group, PerspectiveCamera } from "three";
import { creaBinario } from "skene";
import { BANCO_PER_LIVELLO, COPPIE, filamenti, IMPULSO, impulsi, NODI } from "../src/scena/notte/disposizione.mjs";
import notte from "../src/scena/notte/index.mjs";

const sb = JSON.parse(readFileSync(new URL("../../../storia/storyboard.json", import.meta.url)));
const tappa = sb.tappe.find((t) => t.id === "notte");
const macchine = JSON.parse(readFileSync(new URL("../../../contenuti/nomi-pubblici.json", import.meta.url))).macchine;
const ease = (t) => -(Math.cos(Math.PI * t) - 1) / 2;

test("quattro nodi, uno per macchina nell'ordine di nomi-pubblici.json, alle posizioni e coi diametri dello storyboard", () => {
  assert.deepEqual(NODI.map((n) => n.id), macchine.map((m) => m.id));
  for (const n of NODI) {
    assert.ok(tappa.movimento[0].includes(`(${n.posizione.join(", ")})`), `${n.id} non nello storyboard`);
    assert.ok(n.diametro >= 1.2 && n.diametro <= 2, n.id);
  }
  assert.equal(COPPIE.length, 5, "cinque filamenti");
  for (const m of macchine) assert.ok(m.nome.en.split(/\s+/).length <= 4, `etichetta oltre 4 parole: ${m.nome.en}`);
});

test("notte-2: a tempo 0 (banco congelato) un impulso è a metà di un filamento, lontano dai nodi; uno ogni 1,5 s in 2 s", () => {
  const [im] = impulsi(0);
  assert.ok(im && im.s > 0.3 && im.s < 0.7, JSON.stringify(impulsi(0)));
  const curve = filamenti();
  const p = curve[im.filamento].curva.getPoint(im.s);
  const piuVicino = Math.min(...NODI.map((n) => Math.hypot(...n.posizione.map((x, i) => x - p.getComponent(i)))));
  assert.ok(piuVicino > 2, `impulso a ${piuVicino} m dal nodo più vicino`);
  // in 30 s: partenze ogni 1,5 s, filamenti diversi uno dopo l'altro, sempre al più due in volo
  const visti = new Set();
  for (let t = 0; t < 30; t += 0.05) {
    const v = impulsi(t);
    assert.ok(v.length >= 1 && v.length <= 2, `t=${t}: ${v.length}`);
    for (const x of v) visti.add(x.n);
  }
  assert.ok(visti.size >= 30 / IMPULSO.ogni - 1);
  for (let n = 1; n < 20; n++) assert.notEqual((impulsi(n * 1.5 - 1)[0] ?? {}).filamento, undefined);
});

function documento() {
  const bottoni = macchine.map((m) => {
    const attr = new Map(), stile = new Map();
    return { dataset: { macchina: m.id }, style: { setProperty: (k, v) => stile.set(k, v) }, stile,
      setAttribute: (k, v) => attr.set(k, v), removeAttribute: (k) => attr.delete(k), hasAttribute: (k) => attr.has(k), attr };
  });
  return { bottoni, querySelectorAll: () => bottoni };
}
function contesto(livello = "medio") {
  return {
    scena: new Group(), camera: new PerspectiveCamera(50, 16 / 9, 0.1, 500), qualita: { livello }, tappa,
    orologio: { tempo: 0, congelato: 0 },
    renderer: { getDrawingBufferSize: (v) => v.set(1280, 720), getSize: (v) => v.set(1280, 720) },
  };
}

test("notte-1: al punto 0,5 i quattro nodi sono nel fotogramma e le quattro etichette HTML sono accese, dentro lo schermo", async () => {
  const doc = documento();
  globalThis.document = doc;
  const m = notte();
  const ctx = contesto();
  await m.carica(ctx);
  creaBinario(tappa.camera, ease).applica(ctx.camera, 0.5);
  m.aggiorna(0.5, 0, ctx);
  assert.deepEqual(doc.bottoni.filter((b) => b.hasAttribute("data-attivo")).map((b) => b.dataset.macchina), NODI.map((n) => n.id));
  for (const b of doc.bottoni) {
    const x = parseFloat(b.stile.get("--etichetta-x")), y = parseFloat(b.stile.get("--etichetta-y"));
    assert.ok(x > 40 && x < 1240 && y > 60 && y < 680, `${b.dataset.macchina}: ${x}, ${y}`);
  }
  assert.equal(ctx.scena.getObjectByName(tappa.hotspot[0].oggetto)?.userData.hotspot, tappa.hotspot[0].id);
  m.esci(ctx);
  assert.equal(doc.bottoni.filter((b) => b.hasAttribute("data-attivo")).length, 0, "fuori dalla tappa nessuna etichetta");
  let liberati = 0;
  ctx.scena.traverse((o) => { for (const x of [o.geometry, o.material].filter(Boolean)) x.addEventListener("dispose", () => liberati++); });
  m.libera(ctx);
  assert.ok(liberati >= 8, `dispose: ${liberati}`);
  assert.equal(ctx.scena.children.length, 0);
  delete globalThis.document;
});

test("difetto del fermo 1: i filamenti (nastri rivolti alla camera) hanno DoubleSide, altrimenti spariscono", async () => {
  const m = notte();
  const ctx = contesto();
  await m.carica(ctx);
  const nastri = ctx.scena.children.filter((o) => o.material?.uniforms?.uImp);
  assert.equal(nastri.length, 1);
  assert.equal(nastri[0].material.side, DoubleSide);
  m.libera(ctx);
});

test("qualità adattiva: banco di 8000 punti all'alto e 2000 al basso (storyboard)", async () => {
  assert.equal(BANCO_PER_LIVELLO.alto, 8000);
  assert.equal(BANCO_PER_LIVELLO.basso, 2000);
  for (const livello of ["basso", "alto"]) {
    const m = notte();
    const ctx = contesto(livello);
    await m.carica(ctx);
    assert.equal(m.stato.banco, BANCO_PER_LIVELLO[livello]);
    m.libera(ctx);
  }
});

test("a scroll e mouse fermi la scena resta viva (S2): tempo negli shader, impulsi che avanzano e cambiano filamento", async () => {
  const m = notte();
  const ctx = contesto();
  await m.carica(ctx);
  ctx.orologio = { tempo: 0, congelato: null };
  creaBinario(tappa.camera, ease).applica(ctx.camera, 0.5);
  m.aggiorna(0.5, 1 / 60, ctx);
  const primo = m.stato.impulsi.map((x) => `${x.n}:${x.s.toFixed(3)}`).join();
  const filamentiVisti = new Set();
  for (let i = 1; i <= 300; i++) {
    ctx.orologio.tempo = i / 60;
    m.aggiorna(0.5, 1 / 60, ctx);
    for (const x of m.stato.impulsi) filamentiVisti.add(x.filamento);
  }
  assert.notEqual(m.stato.impulsi.map((x) => `${x.n}:${x.s.toFixed(3)}`).join(), primo, "gli impulsi si muovono");
  assert.ok(filamentiVisti.size >= 3, `in 5 s impulsi su ${filamentiVisti.size} filamenti`);
  const conTempo = ctx.scena.children.filter((o) => o.material?.uniforms?.uT);
  assert.ok(conTempo.length >= 7 && conTempo.every((o) => o.material.uniforms.uT.value === 5), "il tempo scorre in tutti gli shader");
  m.libera(ctx);
});

test("difetto del giro 3: ogni sprite di luce (nucleo e impulso) va a zero dentro il suo quadrato, niente bordo visibile", async () => {
  const { LUCI } = await import("../src/scena/notte/shader.mjs");
  const [nucleo, impulso] = LUCI.fragment.split("} else {");
  assert.match(nucleo, /alone = [^;]*smoothstep\(uAlone \+ d \* 0\.5,/, "alone del nucleo: zero al bordo (uAlone + d/2 = lato del quadrato)");
  assert.match(impulso, /float k = [^;]*smoothstep\(vR, vR \* [0-9.]+, r\)/, "impulso: zero a r = vR");
});
