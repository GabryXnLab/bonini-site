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
    // il nome è spezzato in lettere per l'entrata: il testo letto (aria-label e contenuto senza tag) resta quello vero
    const [, etichetta, dentro] = html.match(/<h1 aria-label="([^"]+)"[^>]*>(.*?)<\/h1>/s) ?? [];
    assert.equal(etichetta, cv.nome);
    assert.equal(dentro.replace(/<[^>]+>/g, ""), cv.nome);
    const nav = html.match(/<nav class="vista-rapida" id="vista-rapida"[^>]*>.*?<\/nav>/s)?.[0] ?? "";
    for (const a of ["prodotti", "insight", "infrastruttura", "cv", "contatti"]) assert.match(nav, new RegExp(`<a href="#${a}"`), `${pagina}: sagola, ${a}`);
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

test("font: serviti da noi, al più 120 KB, licenza accanto, i precaricati esistono e sono usati", () => {
  const file = readdirSync(new URL("font/", dist));
  const woff = file.filter((f) => f.endsWith(".woff2"));
  const peso = woff.reduce((n, f) => n + readFileSync(new URL(`font/${f}`, dist)).length, 0);
  assert.ok(woff.length > 0 && peso <= 120 * 1024, `font: ${peso} B`);
  assert.equal(file.filter((f) => f.startsWith("OFL-")).length, 2);
  const tokens = readFileSync(new URL("../src/styles/tokens.css", import.meta.url), "utf8");
  for (const f of woff) assert.ok(tokens.includes(`/font/${f}`), `${f}: servito ma senza @font-face`);
  for (const [, url] of leggi("index.html").matchAll(/<link rel="preload" href="([^"]+)" as="font"/g)) assert.ok(existsSync(new URL(`.${url}`, dist)), url);
});

test("sagola: metri crescenti da 0 a 4000 e l'area cambia ai confini delle tappe", async () => {
  const { metri, areaA, tracciato } = await import("../src/scena/sagola.mjs");
  assert.deepEqual([0, 0.12, 0.38, 1].map(metri), [0, 200, 1000, 4000]);
  for (let i = 1; i <= 100; i++) assert.ok(metri(i / 100) >= metri((i - 1) / 100), `scende sempre: ${i}`);
  const { tappe } = JSON.parse(leggi("racconto/storyboard.json"));
  const attese = { soglia: null, crepuscolo: "prodotti", medusa: "insight", notte: "infrastruttura", fondale: "cv" };
  for (const t of tappe) assert.equal(areaA(t.scroll[0]), attese[t.id], t.id);
  assert.equal(areaA(1), "contatti");
  assert.match(tracciato([0, 1, 2], 10), /^M0\.0 0(C[-\d. ]+){2}$/);
});
