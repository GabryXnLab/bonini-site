import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Group, PerspectiveCamera } from "three";
import { creaDinamica, impulso, LUNGHEZZA, N_PROFILO, N_STORIA, profilo, RITMO_MAX, scattoFuga } from "../src/scena/medusa/dinamica.mjs";
import { creaBinario } from "skene";
import { tocca } from "../src/scena/comune/ostacoli.mjs";
import { luceFermo, luceScorre, posto } from "../src/scena/medusa/titolo.mjs";
import { comandi, riquadri } from "./pagina-finta.mjs";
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

const punto = (p, i) => ({ r: p[i * 4], y: p[i * 4 + 1], spesso: p[i * 4 + 3] });

test("campana: il muscolo la piega senza allungarla, il bordo si chiude, la mesoglea è spessa all'apice", () => {
  const aperta = profilo(() => 0), chiusa = profilo(() => 0.25);
  for (const p of [aperta, chiusa]) {
    let arco = 0;
    for (let i = 1; i <= N_PROFILO; i++) arco += Math.hypot(punto(p, i).r - punto(p, i - 1).r, punto(p, i).y - punto(p, i - 1).y);
    assert.ok(Math.abs(arco - LUNGHEZZA) < 1e-3, `arco ${arco}`);
    assert.ok(punto(p, 0).spesso > 5 * punto(p, N_PROFILO).spesso);
  }
  assert.ok(punto(chiusa, N_PROFILO).r < 0.85 * punto(aperta, N_PROFILO).r, "il margine si stringe");
  assert.ok(punto(chiusa, 0).spesso > punto(aperta, 0).spesso, "il gel si gonfia quando la campana si chiude");
});

test("onda di nuoto: il margine si contrae prima dell'apice", () => {
  const appena = profilo((ritardo) => (ritardo < 0.05 ? 0.25 : 0)), aperta = profilo(() => 0);
  const giro = (p, i) => p[i * 4 + 2];
  const k = Math.round(N_PROFILO * 0.75), m = Math.round(N_PROFILO * 0.3);
  assert.ok(giro(appena, k) - giro(aperta, k) > 0.2, "vicino al margine è già piegata");
  assert.ok(Math.abs(giro(appena, m) - giro(aperta, m)) < 1e-6, "verso l'apice non ancora");
});

test("fuga: scatto rapido, rimbalzo elastico, ritorno a riposo, pausa refrattaria", () => {
  assert.equal(scattoFuga(0), 0);
  assert.ok(scattoFuga(0.16) > 0.99);
  const dopo = Array.from({ length: 200 }, (_, i) => scattoFuga(0.16 + i * 0.01));
  assert.ok(Math.min(...dopo) < -0.02, "la campana si riapre oltre il riposo");
  assert.equal(scattoFuga(3), 0);
  const s = creaDinamica();
  for (let i = 0; i < 120; i++) s.avanza(0.5, 1 / 60);
  const prima = s.contrazione, luce = Math.max(...s.storiaL);
  assert.equal(s.fuggi(1), true);
  assert.equal(s.fuggi(1), false, "niente raffica di scatti");
  for (let i = 0; i < 10; i++) s.avanza(0.5, 1 / 60);
  assert.ok(s.contrazione > prima + 0.1, `contrazione ${prima} → ${s.contrazione}`);
  assert.ok(Math.max(...s.storiaL) > luce + 0.5, "lampo");
});

test("veli e tentacoli inseguono la campana: se l'asse gira, la storia ne ricorda la posizione di prima", () => {
  const s = creaDinamica();
  for (let i = 0; i < 120; i++) s.avanza(0.5, 1 / 60, 0, 0, 0);
  for (let i = 0; i < 12; i++) s.avanza(0.5, 1 / 60, 0, 0.3, 0);
  assert.equal(s.storiaA[0], 0);
  assert.ok(Math.abs(s.storiaA[(N_STORIA - 1) * 2] + 0.3) < 1e-6);
});

function contesto(livello = "medio") {
  return {
    scena: new Group(), camera: new PerspectiveCamera(50, 16 / 9, 0.1, 500), qualita: { livello }, tappa,
    orologio: { tempo: 0, congelato: 0 }, renderer: { getSize: (v) => v.set(1280, 720), getDrawingBufferSize: (v) => v.set(1280, 720), getRenderTarget: () => null, setRenderTarget() {}, render() {} },
    campo: { value: null }, effetti: {}, presenza: 1, puntatore: { x: 0, y: 0, vx: 0, vy: 0, forza: 0, attivo: 0 },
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
  assert.ok(liberati >= 20, `dispose ricevuti: ${liberati}`);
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

/** Fa girare il modulo dal vivo per `secondi` con un puntatore dato; ritorna il gruppo e la massima velocità angolare. */
async function dalVivo(puntatore, secondi = 2) {
  const m = medusa(), ctx = contesto();
  await m.carica(ctx);
  ctx.camera.position.set(0, -34.4, 5); ctx.camera.lookAt(0, -34.4, 0); ctx.camera.updateMatrixWorld();
  ctx.orologio = { tempo: 0, congelato: null };
  Object.assign(ctx.puntatore, puntatore);
  const g = ctx.scena.getObjectByName("medusa");
  let salto = 0, storia = null, zPrec = null;
  for (let i = 0; i < secondi * 60; i++) {
    ctx.orologio.tempo += 1 / 60;
    m.aggiorna(0.5, 1 / 60, ctx);
    if (zPrec !== null) salto = Math.max(salto, Math.abs(g.rotation.z - zPrec));
    zPrec = g.rotation.z;
    const u = g.getObjectByName("veli").material.uniforms.uSto.value;
    storia = Math.max(storia ?? 0, u[0].x);
  }
  const r = g.rotation.clone();
  m.libera(ctx);
  return { r, salto, contrazione: storia };
}

test("il puntatore a scroll fermo: la campana si volta da quella parte, senza scatti", async () => {
  const destra = await dalVivo({ x: 0.5, y: 0.2 }), sinistra = await dalVivo({ x: -0.5, y: 0.2 });
  assert.ok(destra.r.z < sinistra.r.z - 0.15, `${destra.r.z} contro ${sinistra.r.z}`);
  assert.ok(destra.r.y > sinistra.r.y + 0.3);
  assert.ok(destra.salto < 0.03, `radianti in un frame ${destra.salto}`);
});

test("passare veloce sulla campana la fa fuggire; la stessa corsa lontano no", async () => {
  const sopra = await dalVivo({ x: 0, y: 0.05, vx: 3, vy: 0, forza: 1 }, 1), lontano = await dalVivo({ x: 0.95, y: -0.95, vx: 3, vy: 0, forza: 1 }, 1);
  assert.ok(sopra.contrazione > lontano.contrazione + 0.08, `${sopra.contrazione} contro ${lontano.contrazione}`);
});

test("budget a qualità media: ≤ 16 draw call e ≤ 350k triangoli; basso circa la metà", async () => {
  const conta = async (livello) => {
    const m = medusa(), ctx = contesto(livello);
    await m.carica(ctx);
    let chiamate = 0, triangoli = 0;
    ctx.scena.traverseVisible((o) => {
      if (!o.isMesh && !o.isPoints) return;
      chiamate++;
      if (o.isMesh) triangoli += ((o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3) * (o.geometry.instanceCount ?? 1);
    });
    m.libera(ctx);
    return { chiamate, triangoli };
  };
  const medio = await conta("medio"), basso = await conta("basso");
  assert.ok(medio.chiamate <= 16 && medio.triangoli <= 350000, JSON.stringify(medio));
  assert.ok(basso.triangoli <= medio.triangoli * 0.55, JSON.stringify({ medio, basso }));
});

// camera e campana a 1280x720 (progresso 0,25, 0,5, 0,75, 0,93) misurate prima delle inquadrature da telefono: regia approvata
const ORO = [[-1.4,-29.6,4.1,0,-30.55,0],
  [0.6,-35.2,4.5,0,-34.35,0],
  [1.6,-41,3.9,0,-39.35,0],
  [0.4951,-41.7738,4.6608,0,-41.6741,0]];

test("desktop invariato: a 1280x720 camera e campana sono quelle approvate", async () => {
  const m = medusa(), ctx = contesto("basso");
  await m.carica(ctx);
  for (const [i, t] of [0.25, 0.5, 0.75, 0.93].entries()) {
    creaBinario(tappa.camera, (x) => x).applica(ctx.camera, t); ctx.camera.updateMatrixWorld();
    m.esci(ctx); m.aggiorna(t, 0, ctx);
    assert.deepEqual([ctx.camera, ...[ctx.scena.getObjectByName("medusa")]].flatMap((o) => o.position.toArray().map((x) => +x.toFixed(4) + 0)), ORO[i], `a ${t}`);
  }
  m.libera(ctx);
});

test("titolo (M-04): spento prima di toccare la barra; fermo, solo dopo 0,85 e via prima della notte", () => {
  assert.equal(luceScorre(64), 0); // la barra finisce a 55 px, più l'aria
  assert.equal(luceScorre(200), 1);
  assert.equal(luceFermo(0.85), 0); assert.equal(luceFermo(0.93), 1); assert.equal(luceFermo(0.97), 0);
});

for (const [W, H] of [[360, 800], [390, 844], [820, 1180], [844, 390]]) test(`telefono ${W}x${H} (M-07): campana sotto la barra e a sinistra del nome della sagola, titolo nell'acqua libera`, async () => {
  const m = medusa(), ctx = contesto("basso"), metri = W > H ? [] : [{ x: W - 96, y: 86, w: 50, h: 21 }]; // in verticale stanno in cima al filo
  const vietati = [...riquadri(comandi([W, H], 0.6, "insight")), ...metri];
  ctx.camera.aspect = W / H; ctx.camera.updateProjectionMatrix();
  ctx.renderer.getSize = ctx.renderer.getDrawingBufferSize = (v) => v.set(W, H);
  await m.carica(ctx);
  for (const t of [0.25, 0.5, 0.75, 0.93]) {
    creaBinario(tappa.camera).applica(ctx.camera, t);
    m.aggiorna(t, 0, ctx);
    const c = ctx.scena.getObjectByName("medusa").position, v = c.clone().project(ctx.camera);
    const r = H / 2 / (c.distanceTo(ctx.camera.position) * Math.tan((ctx.camera.fov * Math.PI) / 360));
    const x = (v.x * 0.5 + 0.5) * W, y = (0.5 - v.y * 0.5) * H, campana = { x: x - r, y: y - 0.65 * r, w: 2 * r, h: 1.1 * r };
    assert.ok(campana.x >= 0 && !vietati.some((o) => tocca(o, campana)), `campana a ${t}: ${JSON.stringify(campana)}`);
    const p = posto({ larghezza: W, altezza: H, coricato: W > H, cima: campana.y, destra: campana.x + campana.w }, vietati);
    // tre righe da 34 px: l'ingombro massimo del titolo con queste larghezze
    const b = { x: p.x - p.largo / 2, y: p.y - 58, w: p.largo, h: 116 };
    assert.ok(p.largo > (W > H ? 220 : 270), `titolo largo ${p.largo}`); // sotto, «AI» resta da solo sulla quarta riga
    assert.ok(b.x >= 0 && b.x + b.w <= W && ![campana, ...vietati].some((o) => tocca(o, b)), `titolo a ${t}: ${JSON.stringify({ b, campana })}`);
  }
  m.libera(ctx);
});
