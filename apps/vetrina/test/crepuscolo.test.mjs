import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { Group, PerspectiveCamera, Vector3 } from "three";
import { creaBinario } from "skene";
import { tocca } from "../src/scena/comune/ostacoli.mjs";
import { comandi, riquadri } from "./pagina-finta.mjs";
import { attiva, colloca, disponi, INGOMBRO, luce, passo, QUOTE, ritmo, Z } from "../src/scena/crepuscolo/disposizione.mjs";
import { collegaEtichette } from "../src/scena/crepuscolo/etichette.mjs";
import crepuscolo from "../src/scena/crepuscolo/index.mjs";

const sb = JSON.parse(readFileSync(new URL("../../../storia/storyboard.json", import.meta.url)));
const tappa = sb.tappe.find((t) => t.id === "crepuscolo");
const prodotti = JSON.parse(readFileSync(new URL("../../../contenuti/prodotti.json", import.meta.url))).vetrina;
const forme = disponi(tappa);
const binario = () => creaBinario(tappa.camera, (t) => t); // easing "none": il ritmo sta nei punti del binario

test("sei forme, una per prodotto nell'ordine di prodotti.json#vetrina, lati alternati", () => {
  assert.deepEqual(forme.map((f) => f.id), prodotti.map((p) => p.id));
  forme.forEach((f, i) => { assert.equal(f.posizione.y, QUOTE[i]); assert.equal(f.posizione.z, Z); assert.equal(f.lato, i % 2 ? 1 : -1); });
  for (let i = 1; i < forme.length; i++) assert.ok(forme[i].fuoco > forme[i - 1].fuoco, "in primo piano una dopo l'altra");
});

test("crepuscolo-1: al fuoco di ogni forma una sola in primo piano, nella sua metà, alta 45-75 % del fotogramma", () => {
  assert.equal(tappa.camera.easing, "none", "il test usa lo stesso easing della tappa");
  const cam = new PerspectiveCamera(50, 16 / 9, 0.1, 500);
  const b = binario();
  for (const f of forme) {
    assert.equal(attiva(forme, f.fuoco), f.indice);
    b.applica(cam, f.fuoco); cam.updateMatrixWorld();
    const v = f.posizione.clone().project(cam);
    assert.ok(Math.sign(v.x) === f.lato && Math.abs(v.x) > 0.3 && Math.abs(v.x) < 0.7, `${f.id}: x ${v.x}`);
    const h = INGOMBRO[f.id][1] / (f.posizione.distanceTo(cam.position) * Math.tan((cam.fov * Math.PI) / 360));
    assert.ok(h > 0.45 && h < 0.75, `${f.id}: altezza ${h}`);
  }
  assert.notEqual(attiva(forme, 0.25), attiva(forme, 0.5), "crepuscolo-3: forme diverse a 0,25 e 0,5");
});

test("mai un quadro vuoto: in ogni punto della tappa almeno un organismo ha il centro nel fotogramma", () => {
  const cam = new PerspectiveCamera(50, 16 / 9, 0.1, 500), b = binario(), p = new Vector3();
  for (let i = 0; i <= 100; i++) {
    const t = i / 100;
    b.applica(cam, t); cam.updateMatrixWorld();
    const dentro = forme.filter((f) => { colloca(f, t, p); p.project(cam); return Math.abs(p.x) < 0.95 && Math.abs(p.y) < 0.95 && Math.abs(passo(f, t)) < 1.35; });
    assert.ok(dentro.length >= 1, `vuoto a ${t}`);
  }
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
    puntatore: { x: 0, y: 0, attivo: 0, forza: 0, mondo: (_, __, out) => out }, effetti: {},
    renderer: { getRenderTarget: () => null, setRenderTarget() {}, clear() {}, render() {}, getDrawingBufferSize: (v) => v.set(1280, 720), getSize: (v) => v.set(1280, 720) },
  };
}

test("modulo: hotspot per forma, una sola etichetta HTML accesa accanto alla forma in primo piano (crepuscolo-2)", async () => {
  const doc = documento();
  const m = crepuscolo();
  const ctx = contesto(doc);
  await m.carica(ctx);
  for (const f of forme) assert.equal(ctx.scena.getObjectByName(f.oggetto)?.userData.hotspot, f.id);
  const b = binario(), qui = forme[2].fuoco;
  b.applica(ctx.camera, qui);
  m.aggiorna(qui, 0, ctx);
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

async function alFuoco(i) {
  const m = crepuscolo(), ctx = contesto(null), t = forme[i].fuoco;
  await m.carica(ctx);
  binario().applica(ctx.camera, t);
  ctx.orologio = { tempo: 0, congelato: null };
  const vai = (secondi) => { for (let k = 0; k < secondi * 60; k++) { ctx.orologio.tempo += 1 / 60; m.aggiorna(t, 1 / 60, ctx); } };
  m.aggiorna(t, 1 / 60, ctx);
  const radice = ctx.scena.getObjectByName(`organismo-${forme[i].id}`);
  return { m, ctx, t, vai, radice, perno: radice.children[0] };
}

test("modulo: a scroll e mouse fermi la scena resta viva (S2): assetto e tempo negli shader", async () => {
  const { m, ctx, vai, perno } = await alFuoco(2);
  const r0 = perno.rotation.clone();
  vai(5);
  assert.ok(Math.abs(perno.rotation.x - r0.x) + Math.abs(perno.rotation.y - r0.y) + Math.abs(perno.rotation.z - r0.z) > 0.02, "l'organismo oscilla");
  assert.ok(Math.abs(perno.children[0].material.uniforms.uT.value - 5) < 0.02, "il tempo scorre negli shader");
  m.libera(ctx);
});

test("interazione: ogni organismo reagisce al puntatore vicino entro mezzo secondo, si gira verso di lui e poi si calma", async () => {
  for (let i = 0; i < forme.length; i++) {
    const { m, ctx, vai, radice, perno } = await alFuoco(i);
    const p = radice.position.clone().project(ctx.camera), y0 = perno.rotation.y;
    Object.assign(ctx.puntatore, { x: p.x + 0.15, y: p.y + 0.1, attivo: 1 });
    vai(1 / 60);
    assert.ok(m.stato.reazioni[i] < 0.3, `${forme[i].id}: inerzia, niente scatto (${m.stato.reazioni[i]})`);
    vai(0.5);
    assert.ok(m.stato.reazioni[i] > 0.6, `${forme[i].id}: reagisce (${m.stato.reazioni[i]})`);
    assert.ok(perno.rotation.y - y0 > 0.05, `${forme[i].id}: si orienta verso il puntatore`);
    if (forme[i].id === "tinydecider") assert.ok(radice.position.x < forme[i].posizione.x - 0.1, "la Clione schizza dal lato opposto");
    Object.assign(ctx.puntatore, { x: -p.x * 2, y: -0.9 });
    vai(4);
    assert.ok(m.stato.reazioni[i] < 0.1, `${forme[i].id}: si calma`);
    m.libera(ctx);
  }
});

test("banco: stesso stato d'ingresso, stesso assetto, qualunque cosa si sia vista prima", async () => {
  const m = crepuscolo(), ctx = contesto(null);
  await m.carica(ctx);
  const leggi = (t) => { binario().applica(ctx.camera, t); m.aggiorna(t, 0, ctx); return ctx.scena.getObjectByName("organismo-build-kit").children[0].rotation.toArray().slice(0, 3); };
  ctx.orologio = { tempo: 1.4, congelato: 1400 };
  const prima = leggi(forme[1].fuoco);
  leggi(forme[4].fuoco);
  assert.deepEqual(leggi(forme[1].fuoco), prima);
  m.libera(ctx);
});

test("budget: in ogni punto al più 16 draw call e 350k triangoli, strato fuori fuoco e sfocatura compresi", async () => {
  const m = crepuscolo(), ctx = contesto(null);
  await m.carica(ctx);
  let calls = 0, tri = 0;
  ctx.renderer.render = (scena) => scena.traverseVisible((o) => { if (o.isMesh) { calls++; tri += (o.geometry.index?.count ?? 3) / 3; } });
  let max = [0, 0];
  for (let i = 0; i <= 60; i++) {
    calls = tri = 0;
    binario().applica(ctx.camera, i / 60);
    m.aggiorna(i / 60, 0, ctx);
    ctx.renderer.render(ctx.scena);
    max = [Math.max(max[0], calls), Math.max(max[1], tri)];
  }
  console.log(`crepuscolo: ${max[0]} draw call, ${max[1]} triangoli al massimo`);
  assert.ok(max[0] <= 16, `${max[0]} draw call`);
  assert.ok(max[1] <= 350000, `${max[1]} triangoli`);
  m.libera(ctx);
});

test("difetto della medusa condivisa: la tappa non importa niente dalle altre tappe", () => {
  for (const f of readdirSync(new URL("../src/scena/crepuscolo/", import.meta.url), { recursive: true }).filter((x) => x.endsWith(".mjs")))
    assert.doesNotMatch(readFileSync(new URL(`../src/scena/crepuscolo/${f}`, import.meta.url), "utf8"), /from "[./]*\/(medusa|soglia|notte|fondale)\//, f);
});

test("difetto del fermo: l'ancora dei bottoni non ha transform (il bottone fixed seguirebbe lei, non il viewport)", () => {
  const pagina = ["../src/pages/racconto/index.astro", "../src/components/Racconto.astro", "../src/styles/racconto.css"].map((f) => readFileSync(new URL(f, import.meta.url), "utf8")).join("\n");
  const regola = /\.ancora\s*\{([^}]*)\}/.exec(pagina)?.[1] ?? "";
  assert.ok(regola && !/transform|filter|perspective|contain/.test(regola), regola);
});

// camera e organismi visibili a 1280x720 (progresso 0,25, 0,5, 0,75, 0,93) misurati prima delle inquadrature da telefono
const ORO = [[0.82,-14.015,5.2151,1.8098,-14.1744,-4.0022],
  [0,-18.7,4.6,-2.212,-17.6308,-6.5893],
  [-0.8177,-23.385,5.0029,-1.775,-23.2229,-4.0012],
  [0.3059,-26.2383,4.8588,1.916,-26.315,-5.6179]];

test("desktop invariato: a 1280x720 camera e organismi sono quelli approvati", async () => {
  const m = crepuscolo(), ctx = contesto(null);
  ctx.qualita.livello = "basso";
  await m.carica(ctx);
  for (const [i, t] of [0.25, 0.5, 0.75, 0.93].entries()) {
    creaBinario(tappa.camera, (x) => x).applica(ctx.camera, t); ctx.camera.updateMatrixWorld();
    m.esci(ctx); m.aggiorna(t, 0, ctx);
    assert.deepEqual([ctx.camera, ...forme.map((f) => ctx.scena.getObjectByName(`organismo-${f.id}`)).filter((o) => o?.visible)].flatMap((o) => o.position.toArray().map((x) => +x.toFixed(4) + 0)), ORO[i], `a ${t}`);
  }
  m.libera(ctx);
});

test("ritmo da telefono (M-14): stessi estremi e fuochi, sempre avanti, e a 0,5 un organismo solo ha il primo piano", () => {
  let prima = -1, senza = 0;
  for (let i = 0; i <= 400; i++) {
    const t = i / 400, r = ritmo(forme, t, 1);
    assert.equal(ritmo(forme, t, 0), t);
    assert.ok(r > prima, `indietro a ${t}`);
    prima = r;
    if (t > forme[0].fuoco && t < forme.at(-1).fuoco && attiva(forme, r) < 0) senza++;
  }
  for (const f of forme) assert.ok(Math.abs(ritmo(forme, f.fuoco, 1) - f.fuoco) < 1e-9);
  assert.equal(attiva(forme, ritmo(forme, 0.5, 1)), 3);
  assert.ok(senza / 400 < 0.08, `senza nome per ${senza / 4} % della tappa`);
});

for (const [W, H] of [[360, 800], [390, 844], [820, 1180], [844, 390]]) test(`telefono ${W}x${H} (M-14, M-15): il nome sta dentro i bordi e mai su sagola, metri o barra`, async () => {
  const doc = documento(), m = crepuscolo();
  for (const b of doc.bottoni) b.offsetWidth = 200; // techne-bench, il più lungo, col filamento
  let g = 0;
  const pagina = { querySelectorAll: (s) => (s === "[data-forma]" ? doc.bottoni : comandi([W, H], g, "prodotti")) };
  const ctx = contesto(pagina);
  ctx.qualita.livello = "basso";
  ctx.camera.aspect = W / H; ctx.camera.updateProjectionMatrix();
  ctx.renderer.getSize = ctx.renderer.getDrawingBufferSize = (v) => v.set(W, H);
  try {
    await m.carica(ctx);
    const elementi = pagina.querySelectorAll;
    let nomi = 0;
    for (let i = 0; i <= 50; i++) {
      const t = i / 50;
      g = tappa.scroll[0] + t * (tappa.scroll[1] - tappa.scroll[0]);
      binario().applica(ctx.camera, t); ctx.camera.updateMatrixWorld();
      m.aggiorna(t, 0, ctx);
      const a = doc.bottoni.find((x) => x.hasAttribute("data-attivo"));
      if (!a) continue;
      nomi++;
      const w = a.offsetWidth, lato = a.attr.get("data-lato"), x = parseFloat(a.stile.get("--etichetta-x")), y = parseFloat(a.stile.get("--etichetta-y"));
      const b = { x: x - (lato === "sotto" ? w / 2 : lato === "destra" ? w : 0), y: y - 22, w, h: 44 };
      assert.equal(lato === "sotto", W < H);
      assert.ok(b.x >= 0 && b.x + w <= W && b.y >= 0 && b.y + 44 <= H, `${a.dataset.forma} a ${t} fuori: ${JSON.stringify(b)}`);
      for (const o of riquadri(elementi(".sagola a"))) assert.ok(!tocca(o, b), `${a.dataset.forma} a ${t} su un comando: ${JSON.stringify([o, b])}`);
    }
    assert.ok(nomi > 38, `nome acceso in ${nomi} punti su 51`);
    m.libera(ctx);
  } finally { delete globalThis.document; }
});
