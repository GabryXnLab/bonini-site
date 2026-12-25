import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DoubleSide, Group, PerspectiveCamera, Vector3 } from "three";
import { creaBinario } from "skene";
import { COPPIE, filamenti, IMPULSO, impulsi, lanci, NODI, posizioni, VERMI_PER_LIVELLO } from "../src/scena/notte/disposizione.mjs";
import notte from "../src/scena/notte/index.mjs";
import { comandi, riquadri } from "./pagina-finta.mjs";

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
  // mezz'ora di visita: ogni impulso corre su uno stolone che esiste, mai due volte di fila lo stesso
  for (let n = 0; n < 1200; n++) for (const x of impulsi(n * IMPULSO.ogni)) assert.ok(COPPIE[x.filamento], `t=${n * IMPULSO.ogni}: stolone ${x.filamento}`);
});

function documento(ostacoli = [], stretto = true, filo = 0) {
  const bottoni = macchine.map((m) => {
    const attr = new Map(), stile = new Map();
    return { dataset: { macchina: m.id }, offsetWidth: ostacoli.length ? Math.round(m.nome.it.length * (stretto ? 6.8 : 7.7) + (stretto ? 35 : 58)) : undefined, style: { setProperty: (k, v) => stile.set(k, v) }, stile,
      setAttribute: (k, v) => attr.set(k, v), removeAttribute: (k) => attr.delete(k), hasAttribute: (k) => attr.has(k), attr };
  });
  return { bottoni, querySelector: () => (filo ? { getBoundingClientRect: () => ({ left: filo }) } : null), querySelectorAll: (s) => (s.includes("data-macchina") ? bottoni : ostacoli) };
}
function contesto(livello = "medio", [w, h] = [1280, 720]) {
  return {
    scena: new Group(), camera: new PerspectiveCamera(50, w / h, 0.1, 500), qualita: { livello }, tappa,
    orologio: { tempo: 0, congelato: 0 }, campo: { value: null }, effetti: {},
    puntatore: { x: 0, y: 0, vx: 0, vy: 0, forza: 0, attivo: 0, mondo: (c, d, out = new Vector3()) => out.copy(c.position) },
    renderer: { getDrawingBufferSize: (v) => v.set(w, h), getSize: (v) => v.set(w, h) },
  };
}

for (const [w, h] of [[1280, 720], [1920, 1080], [820, 1180], [390, 844]])
test(`notte-1: al punto 0,5 i quattro nodi sono nel fotogramma e le quattro etichette HTML sono accese, dentro lo schermo e staccate (${w}x${h})`, async () => {
  const doc = documento();
  globalThis.document = doc;
  const m = notte();
  const ctx = contesto("medio", [w, h]);
  await m.carica(ctx);
  creaBinario(tappa.camera, ease).applica(ctx.camera, 0.5);
  m.aggiorna(0.5, 0, ctx);
  assert.deepEqual(doc.bottoni.filter((b) => b.hasAttribute("data-attivo")).map((b) => b.dataset.macchina), NODI.map((n) => n.id));
  for (const b of doc.bottoni) {
    const x = parseFloat(b.stile.get("--etichetta-x")), y = parseFloat(b.stile.get("--etichetta-y"));
    assert.ok(x > 10 && x < w - 10 && y > 60 && y < h - 40, `${b.dataset.macchina}: ${x}, ${y}`);
  }
  const box = m.stato.etichette.map((e) => [e.sx, e.ey - 17, e.sx + e.larga, e.ey + 17]);
  box.forEach((a, i) => {
    assert.ok(a[0] >= 10 && a[2] <= w - 10, `${NODI[i].id} esce dal bordo: ${a}`);
    for (const b of box.slice(i + 1)) assert.ok(a[2] <= b[0] || b[2] <= a[0] || a[3] <= b[1] || b[3] <= a[1], `etichette sovrapposte: ${a} e ${b}`);
  });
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

test("difetto del fermo 1: gli stoloni hanno DoubleSide, altrimenti metà dei triangoli sparisce", async () => {
  const m = notte();
  const ctx = contesto();
  await m.carica(ctx);
  const tubi = ctx.scena.children.filter((o) => o.geometry?.getAttribute?.("aFil"));
  assert.equal(tubi.length, 1);
  assert.equal(tubi[0].material.side, DoubleSide);
  m.libera(ctx);
});

const triangoli = (scena) => {
  let tri = 0, chiamate = 0;
  scena.traverse((o) => { if (!o.isMesh || o.visible === false) return; chiamate++; tri += (o.geometry.index?.count ?? o.geometry.getAttribute("position").count) / 3 * (o.geometry.instanceCount ?? 1); });
  return { tri, chiamate };
};
test("budget (REGIA-2): al medio al più 16 disegni e 350k triangoli, al basso la metà; vermi secondo il livello", async () => {
  for (const [livello, tetto] of [["basso", 175e3], ["medio", 350e3]]) {
    const m = notte();
    const ctx = contesto(livello);
    await m.carica(ctx);
    const { tri, chiamate } = triangoli(ctx.scena);
    assert.ok(tri <= tetto && chiamate <= 16, `${livello}: ${tri} triangoli, ${chiamate} disegni`);
    assert.ok(m.stato.vermi > VERMI_PER_LIVELLO[livello] * 0.8, `vermi: ${m.stato.vermi}`);
    m.libera(ctx);
  }
});

test("il puntatore apre il nodo più vicino, che lancia impulsi verso i nodi legati, e piega gli stoloni; dal vivo con inerzia", async () => {
  const m = notte();
  const ctx = contesto();
  await m.carica(ctx);
  creaBinario(tappa.camera, ease).applica(ctx.camera, 0.5);
  m.aggiorna(0.5, 0, ctx);
  const curve = () => ctx.scena.children.find((o) => o.geometry?.getAttribute?.("aFil")).material.uniforms.uCurve.value.map((p) => p.clone());
  const ferme = curve(), fermi = m.stato.impulsi.length;
  assert.deepEqual([...m.stato.apertura], [0, 0, 0, 0]);
  const p = posizioni()[2].project(ctx.camera);
  Object.assign(ctx.puntatore, { x: p.x, y: p.y, vx: 1, attivo: 1 });
  m.aggiorna(0.5, 0, ctx);
  assert.ok(m.stato.apertura[2] > 0.9 && m.stato.apertura.filter((x) => x > 0).length === 1, m.stato.apertura.join());
  assert.ok(m.stato.impulsi.length > fermi, "impulsi lanciati dal nodo aperto");
  assert.ok(Math.max(...curve().map((c, i) => c.distanceTo(ferme[i]))) > 0.1, "gli stoloni si piegano");
  // dal vivo: niente scatti
  ctx.orologio.congelato = null;
  m.entra(ctx);
  m.aggiorna(0.5, 1 / 60, ctx);
  assert.ok(m.stato.apertura[2] > 0 && m.stato.apertura[2] < 0.2, `apertura al primo frame: ${m.stato.apertura[2]}`);
  m.libera(ctx);
  for (let i = 0; i < 4; i++) for (const x of lanci(i, 3.3)) assert.ok(COPPIE[x.filamento].includes(i));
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
  assert.ok(conTempo.length >= 9 && conTempo.every((o) => o.material.uniforms.uT.value === 5), "il tempo scorre in tutti gli shader");
  m.libera(ctx);
});

test("difetto del giro 3: lo sprite degli impulsi va a zero dentro il suo quadrato, niente bordo visibile", async () => {
  const { creaScintille } = await import("../src/scena/notte/stoloni.mjs");
  assert.match(creaScintille({}).material.fragmentShader, /k = smoothstep\(1\., 0\., r\)/);
});

const separati = (a, b) => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
async function apri(vista, ostacoli = comandi(vista), stretto = true) {
  globalThis.document = documento(ostacoli, stretto, ostacoli.length && vista[0] - (stretto ? 26 : 85));
  const m = notte(), ctx = contesto("basso", vista), binario = creaBinario(tappa.camera, ease);
  await m.carica(ctx);
  delete globalThis.document;
  return { m, ctx, a: (p) => { binario.applica(ctx.camera, p); m.aggiorna(p, 0, ctx); return m.stato.etichette; } };
}

for (const vista of [[360, 800], [390, 844], [844, 390], [667, 375]])
test(`M-03 e M-05 (${vista.join("x")}): a 0,25, 0,5 e 0,75 i quattro nodi sono in quadro e i nomi accesi, mai sopra barra, sagola, metri o un altro nome`, async () => {
  const [W, H] = vista, vietati = riquadri(comandi(vista)), { a } = await apri(vista);
  for (const p of [0.25, 0.5, 0.75]) {
    const lista = a(p);
    for (const e of lista) {
      assert.ok(e.x - e.raggio > 0 && e.x + e.raggio < W - 40 && e.y - e.raggio > 30 && e.y + e.raggio < H, `${p} ${e.id} fuori quadro: ${e.x}, ${e.y}, raggio ${e.raggio}`);
      assert.ok(e.visibile, `${p} ${e.id} senza nome`);
    }
    const nomi = lista.map((e) => ({ x: e.sx, y: e.ey - 17, w: e.larga, h: 34 }));
    nomi.forEach((n, i) => {
      assert.ok(n.x >= 10 && n.x + n.w <= W - 26 - 10 && n.y >= 0 && n.y + n.h <= H, `${p} ${lista[i].id} esce dai bordi`);
      for (const v of vietati) assert.ok(separati(n, v), `${p} ${lista[i].id} sopra un comando: ${JSON.stringify([n, v])}`);
      for (const b of nomi.slice(i + 1)) assert.ok(separati(n, b), `${p} ${lista[i].id}: nomi sovrapposti`);
    });
  }
});

test("M-10: sul telefono nessun nome finché la transizione non è finita", async () => {
  for (const vista of [[390, 844], [844, 390]]) {
    const { ctx, a } = await apri(vista);
    ctx.presenza = 0.5;
    assert.ok(a(0.03).every((e) => !e.visibile));
    ctx.presenza = 1;
    assert.ok(a(0.1).some((e) => e.visibile));
  }
});

test("desktop invariato: camera del binario e nomi dove li ha approvati il proprietario, anche in 21:9 e su un portatile basso", async () => {
  // ex, ey e lato a 1280x720 misurati prima delle correzioni per il telefono
  const APPROVATI = {
    0.25: [[232.1, 449.8, -1], [520.2, 264.4, -1], [954.4, 523.6, 1], [987.8, 296.8, 1]],
    0.5: [[229.2, 299, -1], [507.5, 171.2, -1], [903.3, 393.2, 1], [958.4, 217.8, 1]],
    0.75: [[319.6, 126.3, -1], null, [855.4, 206.6, 1], [911.7, 95.8, 1]],
  };
  for (const vista of [[1280, 720], [1920, 1080], [2560, 1080], [1366, 640]]) {
    const { ctx, a } = await apri(vista, []), regia = new PerspectiveCamera(50, vista[0] / vista[1], 0.1, 500);
    for (const p of [0, 0.25, 0.5, 0.75, 1]) {
      a(p);
      creaBinario(tappa.camera, ease).applica(regia, p);
      assert.deepEqual([ctx.camera.position.toArray(), ctx.camera.quaternion.toArray(), ctx.camera.fov], [regia.position.toArray(), regia.quaternion.toArray(), regia.fov], `${vista} ${p}`);
    }
    assert.deepEqual(posizioni(vista[0] / vista[1]).map((x) => x.toArray()), NODI.map((n) => n.posizione));
  }
  const { ctx, m } = await apri([1280, 720], []), lineare = creaBinario(tappa.camera);
  for (const [p, attesi] of Object.entries(APPROVATI)) {
    lineare.applica(ctx.camera, Number(p)); m.aggiorna(Number(p), 0, ctx);
    m.stato.etichette.forEach((e, i) => {
      assert.equal(e.visibile, attesi[i] !== null, `${p} ${e.id}`);
      if (attesi[i]) assert.ok(Math.abs(e.ex - attesi[i][0]) < 0.1 && Math.abs(e.ey - attesi[i][1]) < 0.1 && e.lato === attesi[i][2], `${p} ${e.id}: ${e.ex}, ${e.ey}`);
    });
  }
});

test("sul tablet in verticale i nomi restano a sinistra del filo della sagola, e dopo una rotazione si rimisurano", async () => {
  const { a } = await apri([820, 1180], comandi([820, 1180]), false);
  for (const p of [0.25, 0.5, 0.75]) for (const e of a(p)) assert.ok(e.visibile && e.sx + e.larga <= 820 - 85 - 10, `${p} ${e.id}: ${e.sx + e.larga}`);
  const { collegaEtichette } = await import("../src/scena/notte/etichette.mjs");
  const { bottoni, rimisura, misura } = collegaEtichette(documento(comandi([390, 844])));
  const prima = misura("rete-mesh");
  bottoni.get("rete-mesh").offsetWidth = prima + 40;
  rimisura();
  assert.equal(misura("rete-mesh"), prima + 40);
});

test("nomi misurati prima che la scena sia pronta (M-03, M-24): la misura corta non resta", async () => {
  const { collegaEtichette } = await import("../src/scena/notte/etichette.mjs");
  const doc = documento(comandi([390, 844])), pagina = { pronta: false, filo: 300 };
  doc.fonts = { status: "loading" };
  doc.querySelector = (s) => (s === ".sagola" ? { getBoundingClientRect: () => ({ left: pagina.filo }) } : pagina.pronta ? {} : null);
  const { bottoni, misura, filo } = collegaEtichette(doc), b = bottoni.get("server-cloud");
  b.offsetWidth = 132; assert.equal(misura("server-cloud"), 132); assert.equal(filo(), 300); // valori letti a 390x844 sul banco: 132 senza filamento, 151 veri
  pagina.pronta = true; b.offsetWidth = 140; assert.equal(misura("server-cloud"), 140); // caratteri ancora in arrivo
  doc.fonts.status = "loaded"; b.offsetWidth = 151; pagina.filo = 342;
  assert.equal(misura("server-cloud"), 151); assert.equal(filo(), 342);
  b.offsetWidth = 999; pagina.filo = 1; assert.equal(misura("server-cloud"), 151); assert.equal(filo(), 342); // poi si conserva: niente layout a ogni frame
});
