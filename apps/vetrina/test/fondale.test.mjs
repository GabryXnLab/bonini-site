import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { DoubleSide, Group, PerspectiveCamera, Vector3 } from "three";
import { creaBinario } from "skene";
import {
  direzioneSuperficie, LUCE, NEBBIA_M, pulsazione, quotaContatti, RISALITA, SEDIMENTO_Y,
} from "../src/scena/fondale/disposizione.mjs";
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

test("modulo: quattro disegni, hotspot dello storyboard sugli oggetti, sedimento DoubleSide, libera fa dispose di tutto", async () => {
  const m = fondale();
  const ctx = contesto();
  await m.carica(ctx);
  creaBinario(tappa.camera, easeOut).applica(ctx.camera, 1);
  m.aggiorna(1, 0, ctx);
  const disegnati = ctx.scena.children.filter((o) => o.visible);
  assert.equal(disegnati.length, 4);
  for (const h of tappa.hotspot) assert.equal(ctx.scena.getObjectByName(h.oggetto)?.userData.hotspot, h.id, h.id);
  const sedimento = ctx.scena.children.find((o) => o.material?.uniforms?.uCerchio);
  assert.equal(sedimento.material.side, DoubleSide);
  let liberati = 0;
  ctx.scena.traverse((o) => { for (const x of [o.geometry, o.material].filter(Boolean)) x.addEventListener("dispose", () => liberati++); });
  m.libera(ctx);
  assert.ok(liberati >= 8, `dispose: ${liberati}`);
  assert.equal(ctx.scena.children.length, 0);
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
  assert.ok(conTempo.length >= 4 && conTempo.every((o) => o.material.uniforms.uT.value === 5), "il tempo scorre");
  m.libera(ctx);
});

test("lezione della notte: la luce va a zero dentro il suo quadrato, niente bordo visibile", async () => {
  const { LUCE: GLSL } = await import("../src/scena/fondale/shader.mjs");
  assert.match(GLSL.fragment, /float k = \([^;]*\) \* smoothstep\(uMezzo, uMezzo \* 0\.[0-9]+, r\);/);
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
