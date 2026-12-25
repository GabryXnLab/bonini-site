import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { DoubleSide, Group, PerspectiveCamera, Vector3 } from "three";
import { creaBinario } from "skene";
import {
  ARRIVO, cameraIniziale, DISCESA, disponiLumi, LUMI, ondeggio, posizioneLume, presenzaLumi, puntoDiscesa, respiro, sineInOut, SOLE,
} from "../src/scena/soglia/disposizione.mjs";
import soglia from "../src/scena/soglia/index.mjs";
import { ACQUA, coloraAcqua, creaLuce } from "../src/scena/soglia/luce.mjs";
import { MODULI } from "../src/scena/costruite.mjs";
import { tocca } from "../src/scena/comune/ostacoli.mjs";
import { comandi, riquadri } from "./pagina-finta.mjs";
import { TESTI } from "../src/components/testi.mjs";

const sb = JSON.parse(readFileSync(new URL("../../../storia/storyboard.json", import.meta.url)));
const tappa = sb.tappe.find((t) => t.id === "soglia");
const pagina = ["../src/pages/racconto/index.astro", "../src/components/Racconto.astro", "../src/styles/racconto.css"].map((f) => readFileSync(new URL(f, import.meta.url), "utf8")).join("\n");
const num = (x) => String(x).replace(".", ",");

function contesto(livello = "medio") {
  return {
    scena: new Group(), camera: new PerspectiveCamera(50, 16 / 9, 0.1, 500), qualita: { livello }, tappa,
    orologio: { tempo: 0, congelato: 0 }, campo: { value: null }, effetti: {}, presenza: 1,
    puntatore: { x: 0, y: 0, vx: 0, vy: 0, forza: 0, attivo: 0 },
    renderer: { getDrawingBufferSize: (v) => v.set(1280, 720), getSize: (v) => v.set(1280, 720) },
  };
}

test("numeri dallo storyboard: sole, lumi, respiro, ondeggio, discesa", () => {
  assert.ok(tappa.luce.includes(`(${SOLE.direzione.join(", ")})`) && tappa.luce.includes(`intensità ${num(SOLE.intensita)}`));
  for (const [id, p] of Object.entries(LUMI)) assert.ok(tappa.movimento.some((m) => m.includes(`${id} (${p.join(", ")})`)), id);
  assert.deepEqual(Object.keys(LUMI), tappa.hotspot.map((h) => h.id));
  assert.ok(tappa.movimento.some((m) => m.includes("±15 % su 4 s") && m.includes(`${num(DISCESA.durata_s)} s (${DISCESA.easing})`)));
  for (let t = 0; t < 8; t += 0.05) {
    for (let i = 0; i < 4; i++) assert.ok(Math.abs(respiro(i, t) - 1) <= 0.1500001);
    const o = ondeggio(t);
    assert.ok(Math.abs(o.x) <= 0.02 && Math.abs(o.y) <= 0.02, "±2 cm");
  }
  assert.ok(Math.abs(respiro(0, 1) - respiro(1, 1)) > 0.05, "respiri sfasati");
  assert.equal(presenzaLumi(0), 1);
  assert.equal(presenzaLumi(1), 0);
});

test("discesa: punto della tappa con la camera alla quota del lume, prima dello spegnimento", () => {
  for (const l of disponiLumi(tappa)) {
    const p = puntoDiscesa(tappa, l.posizione.y, sineInOut);
    assert.ok(p >= 0 && p < 0.88 && presenzaLumi(p) === 1, `${l.id}: ${p}`);
  }
  const cam = new PerspectiveCamera();
  creaBinario(tappa.camera, sineInOut).applica(cam, puntoDiscesa(tappa, -6, sineInOut));
  assert.ok(Math.abs(cam.position.y + 6) < 0.05, `camera a ${cam.position.y}`);
});

test("primo fotogramma (soglia-3): i quattro lumi in quadro a quattro altezze, nella fascia libera sopra il nome (x 25-76 %, y 12-46 %), a distanze diverse; poi alla quota dello storyboard", () => {
  for (const aspetto of [16 / 9, 390 / 844]) {
    const c = cameraIniziale(tappa, aspetto), y = [], d = [];
    for (const l of disponiLumi(tappa)) {
      const p = posizioneLume(l, 0, c).project(c);
      const px = 50 + p.x * 50, py = 50 - p.y * 50;
      assert.ok(px >= 25 && px <= 76 && py >= 12 && py <= 46, `${l.id} nella fascia libera a ${aspetto}: ${px} %, ${py} %`);
      const m = posizioneLume(l, 0, c);
      assert.ok(m.y < -0.6, `${l.id} sott'acqua: ${m.y}`);
      d.push(m.distanceTo(c.position));
      y.push(p.y);
    }
    y.sort((a, b) => a - b);
    for (let i = 1; i < y.length; i++) assert.ok(y[i] - y[i - 1] > 0.05, `altezze diverse: ${y}`);
    d.sort((a, b) => a - b);
    for (let i = 1; i < d.length; i++) assert.ok(d[i] - d[i - 1] > 0.3, `distanze diverse: ${d}`);
  }
  const c = cameraIniziale(tappa, 16 / 9);
  for (const l of disponiLumi(tappa)) assert.ok(posizioneLume(l, ARRIVO, c).distanceTo(new Vector3(...LUMI[l.id])) < 1e-6, l.id);
});

test("acqua ai confini: i colori della tabella di REGIA-2 a inizio e fine tappa", () => {
  const regia = readFileSync(new URL("../../../storia/REGIA-2.md", import.meta.url), "utf8");
  for (const [riga, c] of [["0,00 superficie", ACQUA.inizio], ["0,12 soglia→crepuscolo", ACQUA.fine]]) {
    assert.ok(regia.includes(`| ${riga} | ${c.alto} | ${c.medio} | ${c.basso} |`), riga);
  }
  const u = creaLuce(null);
  for (const [k, c] of [[0, ACQUA.inizio], [1, ACQUA.fine]]) {
    coloraAcqua(u, k);
    for (const [n, v] of [["alto", u.uAlto], ["medio", u.uMedio], ["basso", u.uBasso]]) assert.equal(v.value.getHexString("srgb-linear"), c[n].slice(1));
  }
});

const triangoli = (o) => ((o.geometry.index ?? o.geometry.attributes.position).count / 3) * (o.geometry.instanceCount ?? 1);

test("modulo: otto disegni dentro il budget, hotspot dello storyboard sugli oggetti, creature DoubleSide, libera fa dispose di tutto", async () => {
  const m = soglia();
  const ctx = contesto();
  await m.carica(ctx);
  creaBinario(tappa.camera, sineInOut).applica(ctx.camera, 0.5);
  m.aggiorna(0.5, 0, ctx);
  const disegni = ctx.scena.children.filter((o) => o.visible);
  assert.equal(disegni.length, 8);
  const tri = disegni.filter((o) => o.isMesh).reduce((s, o) => s + triangoli(o), 0);
  assert.ok(tri <= 350000, `triangoli: ${tri}`);
  for (const h of tappa.hotspot) assert.equal(ctx.scena.getObjectByName(h.oggetto)?.userData.hotspot, h.id, h.id);
  for (const n of ["lumi-ombrelle", "lumi-tentacoli"]) assert.equal(ctx.scena.getObjectByName(n).material.side, DoubleSide);
  for (const n of ["lumi-ombrelle", "lumi-tentacoli"]) assert.ok(ctx.scena.getObjectByName(n).geometry.instanceCount >= 4, n);
  const risorse = new Set(); let liberati = 0;
  ctx.scena.traverse((o) => { for (const x of [o.geometry, o.material].filter(Boolean)) risorse.add(x); });
  for (const x of risorse) x.addEventListener("dispose", () => liberati++);
  m.libera(ctx);
  assert.ok(risorse.size >= 16 && liberati === risorse.size, `dispose: ${liberati} su ${risorse.size}`);
  assert.equal(ctx.scena.children.length, 0);
  const basso = soglia(), cb = contesto("basso"); // a basso si dimezza
  await basso.carica(cb);
  const tb = cb.scena.children.filter((o) => o.isMesh && o.visible).reduce((s, o) => s + triangoli(o), 0);
  assert.ok(tb <= tri / 2, `a basso ${tb} su ${tri}`);
  basso.libera(cb);
});

test("puntatore: al banco è funzione del gesto, dal vivo l'ingresso fa il tuffo e i lumi si voltano con inerzia", async () => {
  const leggi = (ctx) => {
    const s = ctx.scena.getObjectByName("superficie").material.uniforms, l = ctx.scena.getObjectByName("lumi-ombrelle").material.uniforms;
    return JSON.stringify([s.uImp.value, s.uPunt.value, l.uAsse.value, Array.from(ctx.scena.getObjectByName("bolle").geometry.attributes.aNasce.array.slice(-560))]);
  };
  const m = soglia(), ctx = contesto();
  await m.carica(ctx);
  m.entra(ctx);
  const fai = (pt, t = 3) => { Object.assign(ctx.puntatore, pt); ctx.orologio.tempo = t; creaBinario(tappa.camera, sineInOut).applica(ctx.camera, 0); m.aggiorna(0, 0, ctx); return leggi(ctx); };
  const fermo = { x: 0, y: 0, vx: 0, vy: 0, forza: 0, attivo: 0 }, mosso = { x: 0.5, y: 0.5, vx: 2.5, vy: 0.5, forza: 0.85, attivo: 1 };
  const a = fai(fermo), b = fai(mosso);
  assert.ok(a !== b, "il gesto cambia la scena");
  fai(fermo, 9);
  assert.ok(fai(mosso) === b, "nessuno stato accumulato");
  assert.ok(ctx.scena.getObjectByName("superficie").material.uniforms.uImp.value.some((v) => v.w > 0), "anelli sulla superficie");
  assert.equal(m.stato.tuffo, -1, "al banco lo stato è a regime");
  m.libera(ctx);

  const vivo = soglia(), cv = contesto();
  await vivo.carica(cv);
  cv.orologio = { tempo: 10, congelato: null };
  vivo.entra(cv);
  const asse = () => cv.scena.getObjectByName("lumi-ombrelle").material.uniforms.uAsse.value[1].clone();
  Object.assign(cv.puntatore, mosso, { x: 0.3, y: -0.1 });
  let prima = null, salto = 0, tuffo = [];
  for (let i = 0; i < 360; i++) {
    cv.orologio.tempo = 10 + i / 60;
    creaBinario(tappa.camera, sineInOut).applica(cv.camera, 0);
    vivo.aggiorna(0, 1 / 60, cv);
    if (prima) salto = Math.max(salto, asse().angleTo(prima));
    prima = asse(); tuffo.push(vivo.stato.tuffo);
  }
  assert.ok(salto > 0 && salto < 0.08, `nessuno scatto: ${salto}`);
  assert.ok(tuffo[0] === 0 && tuffo.at(-1) === -1 && tuffo.filter((x) => x >= 0).length / 60 < 4.2, "tuffo breve, poi a regime");
  vivo.libera(cv);
});

test("a scroll e mouse fermi la scena resta viva (S2): lumi che respirano, tempo negli shader, camera ±2 cm senza deriva", async () => {
  const m = soglia();
  const ctx = contesto();
  await m.carica(ctx);
  ctx.orologio = { tempo: 0, congelato: null };
  creaBinario(tappa.camera, sineInOut).applica(ctx.camera, 0.3);
  const base = ctx.camera.position.clone();
  const luci = [];
  let scartoMax = 0;
  for (let i = 0; i <= 600; i++) { // 10 s fermi, nessuna chiamata della regia
    ctx.orologio.tempo = i / 60;
    m.aggiorna(0.3, 1 / 60, ctx);
    luci.push(m.stato.luci[0]);
    scartoMax = Math.max(scartoMax, ctx.camera.position.distanceTo(base));
  }
  assert.ok(Math.max(...luci) - Math.min(...luci) > 0.25, "il lume respira");
  assert.ok(scartoMax > 0.005 && scartoMax <= 0.0225, `ondeggio ${scartoMax}`);
  const conTempo = ctx.scena.children.filter((o) => o.material?.uniforms?.uT);
  assert.ok(conTempo.length >= 2 && conTempo.every((o) => o.material.uniforms.uT.value === 10), "il tempo scorre");
  m.libera(ctx);
});

test("lezione della notte: ogni bolla va a zero dentro il suo quadrato", async () => {
  const { creaBolle } = await import("../src/scena/soglia/bolle.mjs");
  const f = creaBolle(creaLuce(null), "basso", Math.random).oggetto.material.fragmentShader;
  assert.match(f, /if \(r > 1\.[^)]*\) discard;/);
  assert.match(f, /taglio = smoothstep\(1\., \.[0-9]+, r\)/);
});

test("soglia prima tappa di /racconto/; link veri da tastiera, una parola, apre l'URL dello storyboard; contenitore senza transform", () => {
  assert.equal(Object.keys(MODULI)[0], "soglia");
  const regola = pagina.match(/\.lumi \{([^}]*)\}/)?.[1];
  assert.ok(regola && !/transform|filter|perspective|contain/.test(regola), `lumi: ${regola}`);
  assert.ok(!/from "three"/.test(readFileSync(new URL("../src/scena/soglia/discesa.mjs", import.meta.url), "utf8")),
    "discesa.mjs entra nel JS iniziale: niente three");
  const dist = new URL("../dist/racconto/index.html", import.meta.url);
  if (!existsSync(dist)) return; // verify.sh builda prima dei test
  const html = readFileSync(dist, "utf8");
  const nav = html.match(/<nav class="lumi"[\s\S]*?<\/nav>/)?.[0] ?? "";
  for (const h of tappa.hotspot) {
    const a = nav.match(new RegExp(`<a[^>]*data-lume="${h.id}"[^>]*>([^<]+)</a>`));
    assert.ok(a && a[0].includes(`href="${h.apre}"`), `${h.id} apre ${h.apre} anche senza WebGL`);
    assert.equal(a[1], TESTI.en.aree[h.id]);
    assert.ok(a[1].split(/\s+/).length <= h.etichetta_max_parole, h.id);
  }
});

test("transizione soglia → crepuscolo: le etichette dei lumi si spengono prima del taglio, nessun titolo d'altre tappe", async () => {
  const m = soglia();
  const ctx = contesto();
  await m.carica(ctx);
  creaBinario(tappa.camera, sineInOut).applica(ctx.camera, 0.99);
  m.aggiorna(0.99, 0, ctx);
  assert.ok(m.stato.presenza < 0.05 && m.stato.presenza <= 0.5, `lumi a ${m.stato.presenza}`);
  m.libera(ctx);
  // al punto 0 del crepuscolo nessuna forma è in primo piano: nessuna etichetta di prodotto
  const { attiva, disponi } = await import("../src/scena/crepuscolo/disposizione.mjs");
  assert.equal(attiva(disponi(sb.tappe.find((t) => t.id === "crepuscolo")), 0), -1);
});

test("etichette della soglia: sotto il lume, sopra se sotto sarebbero vicine alla barra in basso", async () => {
  const { collegaEtichette, SPAZIO_BARRA } = await import("../src/scena/soglia/etichette.mjs");
  const el = () => ({ dataset: {}, style: { v: {}, setProperty(k, x) { this.v[k] = x; } }, offsetHeight: 28, attr: {},
    setAttribute(k) { this.attr[k] = true; }, removeAttribute(k) { delete this.attr[k]; } });
  const a = el(), b = el(); a.dataset.lume = "insight"; b.dataset.lume = "prodotti";
  const barraTop = 770; // 390x844: barra a 770 px dall'alto
  const doc = { querySelectorAll: () => [a, b], querySelector: () => ({ getBoundingClientRect: () => ({ top: barraTop, height: 52 }) }) };
  collegaEtichette(doc).mostra([
    { id: "prodotti", x: 100, y: 300, raggio: 10, visibile: true },
    { id: "insight", x: 200, y: 740, raggio: 10, visibile: true },
  ]);
  assert.equal(b.style.v["--etichetta-y"], "318.0px", "spazio libero: sotto il lume");
  const su = parseFloat(a.style.v["--etichetta-y"]);
  assert.ok(su + a.offsetHeight < 740, `sopra il lume: ${su}`);
  // qualunque posizione del lume: l'etichetta non entra mai nella fascia della barra
  for (let y = 50; y < 840; y += 10) {
    collegaEtichette(doc).mostra([{ id: "insight", x: 200, y, raggio: 10, visibile: true }]);
    const t = parseFloat(a.style.v["--etichetta-y"]);
    assert.ok(t + a.offsetHeight <= barraTop - SPAZIO_BARRA || t + a.offsetHeight <= y, `lume a ${y}: etichetta ${t}-${t + 28}`);
  }
});

test("etichette della soglia: nascoste di norma, col puntatore vicino o il focus da tastiera, con isteresi", async () => {
  const { collegaEtichette, VICINO } = await import("../src/scena/soglia/etichette.mjs");
  let fuoco = false;
  const a = { dataset: { lume: "cv" }, style: { setProperty() {} }, offsetHeight: 28, attr: {}, matches: () => fuoco,
    setAttribute(k) { this.attr[k] = true; }, removeAttribute(k) { delete this.attr[k]; } };
  const e = collegaEtichette({ querySelectorAll: () => [a], querySelector: () => null });
  const prova = (distanza) => { e.mostra([{ id: "cv", x: 200, y: 200, raggio: 30, visibile: true, distanza }]); return "data-attivo" in a.attr; };
  const mezzo = (VICINO.entra(30) + VICINO.esce(30)) / 2;
  assert.equal(prova(Infinity), false, "puntatore assente");
  assert.equal(prova(mezzo), false, "non ancora entrato");
  assert.equal(prova(VICINO.entra(30) - 1), true);
  assert.equal(prova(mezzo), true, "isteresi: resta accesa");
  assert.equal(prova(VICINO.esce(30) + 1), false);
  fuoco = true;
  assert.equal(prova(Infinity), true, "focus da tastiera");
});

test("shader: ogni vertex shader assegna davvero gl_Position (un commento a metà riga l'aveva spento) e nessuno accumula alpha sulle alghe", async () => {
  const m = soglia(), ctx = contesto();
  await m.carica(ctx);
  for (const o of ctx.scena.children.filter((x) => x.visible)) {
    const codice = o.material.vertexShader.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
    assert.match(codice, /gl_Position\s*=/, o.name);
  }
  for (const n of ["kelp-stipiti", "kelp-lamine", "roccia", "banco"]) assert.equal(ctx.scena.getObjectByName(n).material.transparent, false, n);
  m.libera(ctx);
});

// camera e lumi a 1280x720 (progresso 0,25, 0,5, 0,75, 0,93) misurati prima delle inquadrature da telefono: regia approvata
const ORO = [[0.01,-4.2565,5.4029,-2.5598,-3.3822,-4.524,-1.1134,-3.8171,-5.2829,2.0493,-2.88,-7.1663,3.8342,-4.2643,-7.5192],
  [0.01,-5,4,-4.86,-5.8498,-11.571,-2.4003,-8.6401,-12.5571,4.3229,-6.3326,-14.5504,6.3927,-9.7072,-13.6281],
  [0.01,-7.0626,2.5675,-5,-6,-12,-2.4786,-8.9338,-13,4.4614,-6.5428,-15,6.5485,-10.0385,-14],
  [0.01,-7.9272,2.048,-5,-6,-12,-2.4786,-8.9338,-13,4.4614,-6.5428,-15,6.5485,-10.0385,-14]];

test("desktop invariato: a 1280x720 camera e lumi sono quelli approvati", async () => {
  const m = soglia(), ctx = contesto("basso");
  await m.carica(ctx);
  for (const [i, t] of [0.25, 0.5, 0.75, 0.93].entries()) {
    creaBinario(tappa.camera, sineInOut).applica(ctx.camera, t); ctx.camera.updateMatrixWorld();
    m.esci(ctx); m.aggiorna(t, 0, ctx);
    assert.deepEqual([ctx.camera, ...tappa.hotspot.map((h) => ctx.scena.getObjectByName(h.oggetto))].flatMap((o) => o.position.toArray().map((x) => +x.toFixed(4) + 0)), ORO[i], `a ${t}`);
  }
  m.libera(ctx);
});

for (const [W, H] of [[360, 800], [390, 844], [820, 1180], [844, 390]]) test(`telefono ${W}x${H} (M-12): lumi grandi, in quadro e fuori da sagola e barra; i nomi non le toccano`, async () => {
  const link = tappa.hotspot.map((h) => ({ dataset: { lume: h.id }, attr: {}, stile: {}, offsetHeight: 44, offsetWidth: h.id === "infrastruttura" ? 126 : 84,
    style: { setProperty(k, v) { this.v[k] = parseFloat(v); }, v: {} }, matches: () => true, setAttribute(k) { this.attr[k] = true; }, removeAttribute(k) { delete this.attr[k]; } }));
  let g = 0;
  globalThis.document = { querySelector: () => null, querySelectorAll: (s) => (s === "[data-lume]" ? link : comandi([W, H], g, "")) };
  try {
    for (const t of [0.4, 0.5, 0.6, 0.75, 0.85]) {
      g = t * tappa.scroll[1];
      const m = soglia(), ctx = contesto("basso");
    ctx.camera.aspect = W / H; ctx.camera.updateProjectionMatrix();
      ctx.renderer.getSize = ctx.renderer.getDrawingBufferSize = (v) => v.set(W, H);
      await m.carica(ctx);
      creaBinario(tappa.camera, sineInOut).applica(ctx.camera, t);
      m.aggiorna(t, 0, ctx);
      const vietati = riquadri(comandi([W, H], g, ""));
      const tan = Math.tan((ctx.camera.fov * Math.PI) / 360);
      if (t >= 0.5 && t <= 0.75) for (const [i, p] of m.stato.posizioni.entries()) {
        const d = p.distanceTo(ctx.camera.position), v = p.clone().project(ctx.camera), r = (0.33 / (d * tan)) * H * 0.5;
        const x = (v.x * 0.5 + 0.5) * W, y = (0.5 - v.y * 0.5) * H, b = { x: x - r, y: y - r, w: 2 * r, h: 2 * r };
        assert.ok(r > 24, `${link[i].dataset.lume} a ${t}: raggio ${r} px`);
        assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.w <= W && b.y + b.h <= H, `${link[i].dataset.lume} a ${t} fuori quadro: ${JSON.stringify(b)}`);
        assert.ok(!vietati.some((o) => tocca(o, b)), `${link[i].dataset.lume} a ${t} su un comando`);
      }
      for (const a of link) {
        if (!("data-attivo" in a.attr)) { assert.ok(t < 0.5, `${a.dataset.lume} a ${t}: nessun posto per il nome`); continue; }
        const b = { x: a.style.v["--etichetta-x"] - a.offsetWidth / 2, y: a.style.v["--etichetta-y"], w: a.offsetWidth, h: 44 };
        assert.ok(b.x >= 0 && b.x + b.w <= W && b.y >= 0 && b.y + b.h <= H, `${a.dataset.lume} a ${t} fuori: ${JSON.stringify(b)}`);
        assert.ok(!vietati.some((o) => tocca(o, b)), `${a.dataset.lume} a ${t} su un comando: ${JSON.stringify(b)}`);
      }
      m.libera(ctx);
    }
  } finally { delete globalThis.document; }
});
