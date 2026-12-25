import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { DoubleSide, Group, PerspectiveCamera, Vector3 } from "three";
import { creaBinario } from "skene";
import {
  direzioneSuperficie, INGOMBRO, inquadraTelefono, LUCE, NEBBIA_M, pulsazione, quota, QUOTA_GLSL, quotaContatti, RISALITA, SEDIMENTO_Y, zonaQuieta,
} from "../src/scena/fondale/disposizione.mjs";
import { MAX_SENSIBILI, pianta } from "../src/scena/fondale/giardino.mjs";
import fondale from "../src/scena/fondale/index.mjs";

const sb = JSON.parse(readFileSync(new URL("../../../storia/storyboard.json", import.meta.url)));
const tappa = sb.tappe.find((t) => t.id === "fondale");
const cv = JSON.parse(readFileSync(new URL("../../../contenuti/cv.en.json", import.meta.url)));
const pagina = ["../src/pages/racconto/index.astro", "../src/components/Racconto.astro", "../src/styles/racconto.css"].map((f) => readFileSync(new URL(f, import.meta.url), "utf8")).join("\n");
const easeOut = (t) => 1 - (1 - t) * (1 - t); // power2.out dello storyboard
const num = (x) => String(x).replace(".", ",");

function contesto(livello = "medio") {
  const camera = new PerspectiveCamera(50, 16 / 9, 0.1, 500);
  return {
    scena: new Group(), camera, qualita: { livello }, tappa, orologio: { tempo: 0, congelato: 0 },
    renderer: { getDrawingBufferSize: (v) => v.set(1280, 720), getSize: (v) => v.set(1280, 720) },
  };
}
const schermo = (p, camera) => {
  const q = p.clone().project(camera);
  return { x: (q.x * 0.5 + 0.5), y: (0.5 - q.y * 0.5), z: q.z };
};

test("numeri dallo storyboard: luce, intensità, pulsazione, sedimento, nebbia, risalita", () => {
  assert.ok(tappa.luce.includes(`(${LUCE.posizione.join(", ")})`), "posizione della luce");
  assert.ok(tappa.luce.includes(`intensità ${num(LUCE.intensita)}`));
  assert.ok(tappa.luce.includes(`${LUCE.cerchio_m} m`) && tappa.luce.includes(`${NEBBIA_M} m`));
  assert.ok(tappa.movimento.some((m) => m.includes(`±${LUCE.pulsazione * 100} % su ${LUCE.periodo_s} s`)));
  assert.ok(tappa.movimento.some((m) => m.includes(`y = ${SEDIMENTO_Y}`)));
  assert.ok(tappa.movimento.some((m) => m.includes(`${num(RISALITA.durata_s)} s`) && m.includes(RISALITA.easing)));
  for (let t = 0; t < 10; t += 0.1) assert.ok(Math.abs(pulsazione(t) - 1) <= 0.0800001, `t=${t}`);
  assert.ok(Math.abs(pulsazione(1.25) - 1.08) < 1e-9 && Math.abs(pulsazione(3.75) - 0.92) < 1e-9);
});

test("fondale-1 e fondale-2 al punto 1: luce al centro e nel fotogramma col sedimento sotto; superficie in alto al centro", () => {
  const { camera } = contesto();
  creaBinario(tappa.camera, easeOut).applica(camera, 1);
  camera.updateMatrixWorld();
  const luce = schermo(new Vector3(...LUCE.posizione), camera);
  assert.ok(Math.abs(luce.x - 0.5) < 0.02 && luce.y > 0.3 && luce.y < 0.8 && luce.z < 1, JSON.stringify(luce));
  const sotto = schermo(new Vector3(LUCE.posizione[0], SEDIMENTO_Y, LUCE.posizione[2]), camera);
  assert.ok(sotto.y > luce.y && sotto.y < 0.9, `sedimento sotto la luce a ${sotto.y}`);
  const sup = schermo(camera.position.clone().addScaledVector(direzioneSuperficie(), 300), camera);
  assert.ok(Math.abs(sup.x - 0.5) < 0.02 && sup.y > 0.02 && sup.y < 0.2 && sup.z < 1, JSON.stringify(sup));
});

const vicino = (o) => o.visible && o.geometry;
const triangoli = (o) => ((o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3) * (o.geometry.isInstancedBufferGeometry ? o.geometry.instanceCount : 1);

test("modulo: entro il budget di disegni e triangoli, hotspot dello storyboard sugli oggetti, sedimento DoubleSide, libera fa dispose di tutto", async () => {
  for (const [livello, tetto] of [["medio", 350000], ["basso", 200000]]) {
    const m = fondale();
    const ctx = contesto(livello);
    await m.carica(ctx);
    creaBinario(tappa.camera, easeOut).applica(ctx.camera, 1);
    m.aggiorna(1, 0, ctx);
    const disegnati = ctx.scena.children.filter(vicino);
    assert.ok(disegnati.length >= 8 && disegnati.length <= 16, `${livello}: ${disegnati.length} disegni`);
    const tri = disegnati.filter((o) => o.isMesh).reduce((s, o) => s + triangoli(o), 0);
    assert.ok(tri > 60000 && tri <= tetto, `${livello}: ${Math.round(tri)} triangoli`);
    for (const h of tappa.hotspot) assert.equal(ctx.scena.getObjectByName(h.oggetto)?.userData.hotspot, h.id, h.id);
    const sedimento = ctx.scena.children.find((o) => o.material?.vertexShader?.includes("p.y = quota(p.xz)"));
    assert.equal(sedimento.material.side, DoubleSide);
    const attesi = new Set();
    let liberati = 0;
    ctx.scena.traverse((o) => { for (const x of [o.geometry, o.material, o.material?.uniforms?.uOmbre?.value, o.material?.uniforms?.uRumore?.value].filter(Boolean)) attesi.add(x); });
    for (const x of attesi) x.addEventListener("dispose", () => liberati++);
    m.libera(ctx);
    assert.equal(liberati, attesi.size, "geometrie, materiali e texture di ombre e rumore");
    assert.equal(ctx.scena.children.length, 0);
  }
});

test("geometria del giardino: numeri finiti, organismi radicati al fondo, fuori dal riquadro dei contatti", () => {
  const { geometria, corpi, sensibili } = pianta("medio");
  for (const n of ["position", "aBase", "aPar"]) assert.ok(geometria.attributes[n].array.every(Number.isFinite), n);
  assert.ok(sensibili.length >= 20 && sensibili.length <= MAX_SENSIBILI, `${sensibili.length} creature sensibili`);
  for (const c of sensibili) assert.ok(c.y > quota(c.x, c.z) - 0.1 && c.y < quota(c.x, c.z) + 4, JSON.stringify(c));
  assert.ok(corpi.filter((c) => zonaQuieta(c.x, c.z)).every((c) => c.h < 0.2), "sotto l'email solo cose minute");
});

test("il fondo in JS e in GLSL è lo stesso rilievo", () => {
  const js = QUOTA_GLSL.match(/return ([\s\S]*?);/)[1];
  const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const glsl = new Function("x", "z", "sin", "smoothstep", "exp", `const d = -z - 8.; return ${js};`);
  for (const [x, z] of [[0, -8], [3.2, -4], [-7, -20], [11, -31]]) assert.ok(Math.abs(glsl(x, z, Math.sin, smoothstep, Math.exp) - quota(x, z)) < 1e-6, `${x},${z}`);
});

test("il puntatore a scroll fermo: conchiglia che si apre e segue, anemoni ritratti, pesci in fuga, sabbia; poi tutto si posa", async () => {
  const m = fondale();
  const ctx = contesto();
  await m.carica(ctx);
  creaBinario(tappa.camera, easeOut).applica(ctx.camera, 1);
  ctx.camera.updateMatrixWorld();
  ctx.orologio = { tempo: 0, congelato: null };
  ctx.puntatore = { x: 0, y: 0, vx: 0, vy: 0, forza: 0, attivo: 0 };
  const uniform = (n) => ctx.scena.children.find((o) => o.material?.uniforms?.[n]).material.uniforms[n].value;
  const gira = (s, da) => { for (let i = 1; i <= s * 60; i++) { ctx.orologio.tempo = da + i / 60; m.aggiorna(1, 1 / 60, ctx); } };
  gira(0.1, 0);
  const luce0 = uniform("uLuce") / m.stato.puls;
  assert.ok(uniform("uVia").every((v) => v.w === 0), "senza gesti niente sabbia");
  const c = pianta("medio").sensibili[1], p = new Vector3(c.x, c.y, c.z).project(ctx.camera);
  Object.assign(ctx.puntatore, { x: p.x, y: p.y, vx: 1.5, vy: 0, forza: 0.6, attivo: 1 });
  gira(0.5, 0.1);
  assert.ok(m.stato.ritiro[1] > 0.6, `l'anemone si ritrae in mezzo secondo: ${m.stato.ritiro[1]}`);
  assert.ok(m.stato.paura > 0.4 && m.stato.girata > 0.03 && uniform("uVia").some((v) => v.w > 0));
  assert.ok(uniform("uLuce") / m.stato.puls > luce0 * 1.02, "la perla si accende");
  Object.assign(ctx.puntatore, { x: 0, y: 0.9, vx: 0, vy: 0, forza: 0, attivo: 0 });
  gira(12, 0.6);
  assert.ok(m.stato.ritiro[1] < 0.05 && m.stato.paura < 0.05, "si riapre da sola");
  // al banco: stesso ingresso, stesso stato, senza memoria dei frame prima
  ctx.orologio = { tempo: 1, congelato: 1000 };
  Object.assign(ctx.puntatore, { x: 0.5, y: -0.2, vx: 2, vy: 0, forza: 0.7, attivo: 1 });
  m.aggiorna(1, 0, ctx); const a = JSON.stringify([m.stato, uniform("uVia"), uniform("uOrig")]);
  m.aggiorna(0.4, 0, ctx); m.aggiorna(1, 0, ctx);
  assert.equal(JSON.stringify([m.stato, uniform("uVia"), uniform("uOrig")]), a);
  m.libera(ctx);
});

test("a scroll e mouse fermi la scena resta viva (S2): la luce pulsa, il tempo scorre in tutti gli shader", async () => {
  const m = fondale();
  const ctx = contesto();
  await m.carica(ctx);
  ctx.orologio = { tempo: 0, congelato: null };
  creaBinario(tappa.camera, easeOut).applica(ctx.camera, 1);
  const visti = [];
  for (let i = 0; i <= 300; i++) {
    ctx.orologio.tempo = i / 60;
    m.aggiorna(1, 1 / 60, ctx);
    visti.push(m.stato.puls);
  }
  assert.ok(Math.max(...visti) - Math.min(...visti) > 0.1, "in 5 s la luce sale e scende");
  const conTempo = ctx.scena.children.filter((o) => o.material?.uniforms?.uT);
  assert.ok(conTempo.length >= 8 && conTempo.every((o) => o.material.uniforms.uT.value === 5), "il tempo scorre");
  m.libera(ctx);
});

test("lezione della notte: ciò che è trasparente va a zero dentro il suo quadrato, niente bordo visibile", () => {
  const sorgente = (f) => readFileSync(new URL(`../src/scena/fondale/${f}.mjs`, import.meta.url), "utf8");
  assert.match(sorgente("primopiano"), /vec2 bordo = smoothstep\(vec2\(\.5\), vec2\(\.\d+\), abs\(vQ - vec2\(0\., \.5\)\)\)/);
  assert.match(sorgente("polvere"), /if \(r > 1\.[^)]*\) discard;[\s\S]*smoothstep\(1\., \.1, r\)[\s\S]*smoothstep\(1\., \.3, r\)/);
});

test("la tappa sta in piedi da sola: niente da altre tappe", () => {
  for (const f of readdirSync(new URL("../src/scena/fondale/", import.meta.url)))
    assert.ok(!/from "\.\.\/(medusa|notte|crepuscolo|soglia)\//.test(readFileSync(new URL(`../src/scena/fondale/${f}`, import.meta.url), "utf8")), f);
});

test("fondale-3 e lezioni 1, 6, 7: contatti veri da contenuti/, solo nella tappa, senza transform sul contenitore", () => {
  const q = quotaContatti(tappa, 2700);
  assert.ok(q.progresso >= tappa.scroll[0] && q.progresso < tappa.scroll[1], "i contatti compaiono solo nel fondale");
  for (const classe of ["contatti", "contatti-riga"]) {
    const regola = pagina.match(new RegExp(`\\.${classe} \\{([^}]*)\\}`))?.[1];
    assert.ok(regola && !/transform|filter|perspective|contain/.test(regola), `${classe}: ${regola}`);
  }
  assert.ok(!/from "three"/.test(readFileSync(new URL("../src/scena/fondale/risalita.mjs", import.meta.url), "utf8")),
    "risalita.mjs entra nel JS iniziale: niente three");
  const dist = new URL("../dist/racconto/index.html", import.meta.url);
  if (!existsSync(dist)) return; // verify.sh builda prima dei test
  const html = readFileSync(dist, "utf8");
  const sezione = html.match(/<section aria-label="Contact"[\s\S]*?<\/section>/)?.[0] ?? "";
  assert.ok(sezione.includes(`href="mailto:${cv.email}"`), "email da contenuti/cv.en.json");
  const testi = [...sezione.matchAll(/>([^<>]+)</g)].map((m) => m[1].trim()).filter(Boolean);
  assert.deepEqual(testi, [cv.email, "CV", "Resurface"]);
  for (const [i, h] of tappa.hotspot.entries()) {
    assert.ok(testi[i + 1].split(/\s+/).length <= h.etichetta_max_parole, h.id);
    assert.ok(sezione.includes(`data-apre="${h.apre}"`), `${h.id} apre ${h.apre} anche senza WebGL`);
  }
});

test("raccordo notte → fondale continuo e, fra 0,78 e 0,92, sempre un nodo o la luce nel fotogramma (rifinitura S4: schermo vuoto verso l'85 %)", async () => {
  const { NODI } = await import("../src/scena/notte/disposizione.mjs");
  const notte = sb.tappe.find((t) => t.id === "notte");
  assert.deepEqual(notte.camera.binario.at(-1), tappa.camera.binario[0], "posizione di camera uguale al taglio");
  assert.deepEqual(notte.camera.guarda.at(-1), tappa.camera.guarda[0], "punto guardato uguale al taglio");
  assert.equal(notte.scroll[1], tappa.scroll[0]);
  const easeNotte = (t) => -(Math.cos(Math.PI * t) - 1) / 2, easeFondale = (t) => 1 - (1 - t) ** 3; // sine.inOut, power2.out (cubica in GSAP)
  const binari = [[notte, easeNotte, NODI.map((n) => new Vector3(...n.posizione))], [tappa, easeFondale, [new Vector3(...LUCE.posizione)]]]
    .map(([t, e, oggetti]) => ({ t, oggetti, b: creaBinario(t.camera, e) }));
  for (const aspetto of [1280 / 720, 390 / 844]) {
    const camera = new PerspectiveCamera(50, aspetto, 0.1, 500);
    for (let g = 0.78; g <= 0.9201; g += 0.005) {
      const { t, oggetti, b } = binari[g > 0.8501 ? 1 : 0];
      b.applica(camera, (g - t.scroll[0]) / (t.scroll[1] - t.scroll[0])); camera.updateMatrixWorld(); camera.updateProjectionMatrix();
      const visibili = oggetti.filter((o) => { const v = o.clone().project(camera); return v.z < 1 && Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.7; });
      assert.ok(visibili.length > 0, `scroll ${g.toFixed(3)} a ${aspetto.toFixed(2)}: né nodi né luce nel fotogramma`);
    }
  }
});

test("M-06 e M-13: sul telefono la conchiglia riempie la fascia libera e lascia all'email la sabbia; desktop invariato", () => {
  const binario = creaBinario(tappa.camera, easeOut);
  // cima della riga dei contatti: styles/racconto.css
  for (const [w, h, riga] of [[360, 800, 176], [390, 844, 176], [820, 1180, 176], [844, 390, 121.6], [667, 375, 121.6]]) {
    const camera = new PerspectiveCamera(50, w / h, 0.1, 500);
    const riquadro = (p, telefono = true) => {
      binario.applica(camera, p);
      if (telefono) inquadraTelefono(camera, w, h, p);
      camera.updateMatrixWorld();
      const q = INGOMBRO.map(([v]) => schermo(v, camera));
      return { sx: Math.min(...q.map((v) => v.x)) * w, dx: Math.max(...q.map((v) => v.x)) * w, su: Math.min(...q.map((v) => v.y)) * h, giu: Math.max(...q.map((v) => v.y)) * h };
    };
    for (const p of [0.75, 1]) {
      const r = riquadro(p), prima = riquadro(p, false);
      assert.ok(r.sx > 0 && r.dx < w - 45 && r.su > 60 && r.giu < h - riga - 15, `${w}x${h} a ${p}: ${JSON.stringify(r)}`);
      if (h > w) assert.ok(r.dx - r.sx > 1.2 * (prima.dx - prima.sx) && r.giu > h * 0.6, `${w}x${h} a ${p}: sabbia vuota, ${JSON.stringify([prima, r])}`);
    }
  }
  assert.match(pagina, /\.contatti-riga \{ position: sticky; top: calc\(100svh - 11rem\)/);
  assert.match(pagina, /@media \(max-height: 480px\) \{\s*\.contatti-riga \{ top: calc\(100svh - 7\.6rem\)/);
  assert.match(pagina, /\.email \{[^}]*min-height: 44px/);
  for (const [w, h] of [[1280, 720], [1920, 1080], [2560, 1080], [1366, 640]]) {
    const camera = new PerspectiveCamera(50, w / h, 0.1, 500), regia = camera.clone();
    for (const p of [0, 0.25, 0.5, 0.75, 1]) {
      binario.applica(camera, p); inquadraTelefono(camera, w, h, p);
      binario.applica(regia, p);
      assert.deepEqual([camera.position.toArray(), camera.quaternion.toArray(), camera.fov], [regia.position.toArray(), regia.quaternion.toArray(), regia.fov], `${w}x${h} a ${p}`);
    }
  }
});
