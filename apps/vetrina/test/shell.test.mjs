import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { gzipSync } from "node:zlib";

// Prove sul dist/ della build (verify.sh builda prima di testare).
const dist = new URL("../dist/", import.meta.url);
const leggi = (p) => readFileSync(new URL(p, dist), "utf8");
const cv = JSON.parse(readFileSync(new URL("../../../contenuti/cv.en.json", import.meta.url)));

test("dist presente", () => assert.ok(existsSync(new URL("index.html", dist)), "manca dist/: lancia pnpm --filter vetrina build"));

test("contenuto vero prerenderizzato: nome, ruolo, vista rapida, quattro aree, CV", () => {
  for (const [pagina, lingua] of [["index.html", "en"], ["it/index.html", "it"]]) {
    const html = leggi(pagina);
    assert.match(html, new RegExp(`<html lang="${lingua}"`));
    assert.match(html, new RegExp(`<h1>${cv.nome}</h1>`));
    assert.match(html, /<nav class="vista-rapida" id="vista-rapida">/);
    for (const a of ["prodotti", "insight", "infrastruttura", "cv"]) assert.match(html, new RegExp(`<section id="${a}">`), `${pagina}: area ${a}`);
    assert.match(html, /<skene-scena src="\/racconto\/storyboard.json" style="--altezza-racconto: 2800vh">/);
  }
  assert.ok(leggi("index.html").includes(cv.sintesi.split(". ")[0]), "il ruolo viene da contenuti/");
});

test("JS iniziale della shell: niente three, gzip sotto 10 KB; three in un chunk suo", () => {
  const html = leggi("index.html");
  const iniziali = [...html.matchAll(/<script[^>]*src="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(iniziali.length, 1);
  const js = leggi(`.${iniziali[0]}`);
  // three compare solo nella mappa dei preload di Vite, che parte con l'import() dopo l'LCP
  assert.ok(!/WebGLRenderer|three/i.test(js.replace(/^const __vite__mapDeps=.*$/m, "")), "il caricatore non contiene three");
  assert.ok(gzipSync(js).length < 10 * 1024, `JS iniziale ${gzipSync(js).length} B gzip`);
  const chunk = readdirSync(new URL("_astro/", dist));
  assert.ok(chunk.some((f) => /^three\..*\.js$/.test(f)), "chunk three-*.js presente (il verificatore lo esclude per nome)");
});

test("file della scena di prova serviti", () => {
  const sb = JSON.parse(leggi("prova/storyboard.json"));
  assert.equal(sb.tappe.length, 4);
  assert.ok(JSON.parse(leggi("prova/manifest.json")).tappe.prodotti[0].url === "/prova/forme.json");
});

test("/firma/: sola tappa firma su tutto lo scroll, titolo in HTML con il link dell'hotspot, three non nel JS iniziale", () => {
  const sb = JSON.parse(leggi("firma/storyboard.json"));
  assert.equal(sb.tappe.length, 1);
  assert.equal(sb.tappe[0].firma, true);
  assert.deepEqual(sb.tappe[0].scroll, [0, 1]);
  const html = leggi("firma/index.html");
  assert.match(html, /<skene-scena src="\/firma\/storyboard.json">/);
  assert.ok(html.includes(`<a href="${sb.tappe[0].hotspot[0].apre}">${cv.progetti[0].titolo}</a>`), "titolo della tappa da contenuti/, link dell'hotspot");
  const [src] = [...html.matchAll(/<script[^>]*src="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(!/WebGLRenderer/.test(leggi(`.${src}`)), "il caricatore non contiene three");
});

test("S4: la home en/it monta il racconto di storia/storyboard.json, non le primitive di prova, con le ancore nella sua lingua", () => {
  for (const [pagina, pref] of [["index.html", "/#"], ["en/index.html", "/#"], ["it/index.html", "/it/#"]]) {
    const html = readFileSync(new URL(`../dist/${pagina}`, import.meta.url), "utf8");
    assert.match(html, /<skene-scena src="\/racconto\/storyboard.json"/, pagina);
    assert.ok(!html.includes("/prova/storyboard.json"), `${pagina}: niente storyboard di prova`);
    for (const sel of ["data-lume=", "data-forma=", "data-macchina=", "data-risalita"]) assert.ok(html.includes(sel), `${pagina}: ${sel}`);
    assert.ok(html.includes(`data-apre="${pref}prodotti"`), `${pagina}: ripiego ${pref}prodotti`);
  }
  const css = readFileSync(new URL("../src/styles/vetrina.css", import.meta.url), "utf8");
  assert.match(css, /\.racconto \{ display: none; \}/, "senza scena le ancore restano nascoste e vale il flusso dei capitoli");
});
