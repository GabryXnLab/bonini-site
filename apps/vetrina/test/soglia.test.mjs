import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { DoubleSide, Group, PerspectiveCamera } from "three";
import { creaBinario } from "skene";
import {
  DISCESA, disponiLumi, LUMI, ondeggio, presenzaLumi, puntoDiscesa, respiro, sineInOut, SOLE,
} from "../src/scena/soglia/disposizione.mjs";
import soglia from "../src/scena/soglia/index.mjs";
import { MODULI } from "../src/scena/costruite.mjs";
import { TESTI } from "../src/components/testi.mjs";

const sb = JSON.parse(readFileSync(new URL("../../../storia/storyboard.json", import.meta.url)));
const tappa = sb.tappe.find((t) => t.id === "soglia");
const pagina = ["../src/pages/racconto/index.astro", "../src/components/Racconto.astro", "../src/styles/racconto.css"].map((f) => readFileSync(new URL(f, import.meta.url), "utf8")).join("\n");
const num = (x) => String(x).replace(".", ",");

function contesto(livello = "medio") {
  return {
    scena: new Group(), camera: new PerspectiveCamera(50, 16 / 9, 0.1, 500), qualita: { livello }, tappa,
    orologio: { tempo: 0, congelato: 0 },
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

test("modulo: sei disegni, hotspot dello storyboard sugli oggetti, sprite DoubleSide, libera fa dispose di tutto", async () => {
  const m = soglia();
  const ctx = contesto();
  await m.carica(ctx);
  creaBinario(tappa.camera, sineInOut).applica(ctx.camera, 0.5);
  m.aggiorna(0.5, 0, ctx);
  assert.equal(ctx.scena.children.filter((o) => o.visible).length, 6);
  for (const h of tappa.hotspot) assert.equal(ctx.scena.getObjectByName(h.oggetto)?.userData.hotspot, h.id, h.id);
  for (const o of ctx.scena.children.filter((x) => x.name.startsWith("lume-sprite"))) assert.equal(o.material.side, DoubleSide);
  let liberati = 0;
  ctx.scena.traverse((o) => { for (const x of [o.geometry, o.material].filter(Boolean)) x.addEventListener("dispose", () => liberati++); });
  m.libera(ctx);
  assert.ok(liberati >= 8, `dispose: ${liberati}`);
  assert.equal(ctx.scena.children.length, 0);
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

test("lezione della notte: l'alone del lume va a zero dentro il suo quadrato", async () => {
  const { LUME } = await import("../src/scena/soglia/shader.mjs");
  assert.match(LUME.fragment, /float k = \([^;]*\) \* smoothstep\(uMezzo, uMezzo \* 0\.[0-9]+, r\);/);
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
