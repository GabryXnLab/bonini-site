import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

// F-04: shell DOM, pannello dei prodotti = pagina /{lingua}/open-source/, vita a scroll fermo, nessun testo inventato.
const dist = new URL("../dist/", import.meta.url);
const leggi = (p) => readFileSync(new URL(p, dist), "utf8");
const prodotti = JSON.parse(readFileSync(new URL("../../../contenuti/prodotti.json", import.meta.url))).vetrina;
const css = readFileSync(new URL("../src/styles/vetrina.css", import.meta.url), "utf8");

test("le pagine open-source esistono nelle due lingue con tutti i prodotti da contenuti/ (versione senza JS del pannello)", () => {
  for (const [pagina, lingua] of [["en/open-source/index.html", "en"], ["it/open-source/index.html", "it"]]) {
    const html = leggi(pagina);
    assert.match(html, new RegExp(`<html lang="${lingua}"`));
    for (const p of prodotti) {
      assert.ok(html.includes(`github.com/${p.repo}`), `${pagina}: link a ${p.repo}`);
      for (const m of p.misure) assert.ok(html.includes(m.fonte), `${pagina}: fonte della misura ${m.id}`);
    }
  }
});

test("la home tiene la sezione prodotti nel DOM e il pannello con gli stessi prodotti", () => {
  const html = leggi("index.html");
  assert.match(html, /<section id="prodotti"/);
  assert.match(html, /data-apri-prodotti/);
  for (const p of prodotti) assert.ok(html.includes(p.testo.en.slice(0, 40)), `home: testo di ${p.id}`);
});

test("caricamento e audio: progress nascosto di partenza, interruttore audio nascosto con aria-pressed=false", () => {
  const html = leggi("index.html");
  assert.match(html, /<progress data-skene-progresso max="1" value="0" hidden/);
  assert.match(html, /<button[^>]*aria-pressed="false"[^>]*data-skene-audio[^>]*hidden|<button[^>]*data-skene-audio[^>]*aria-pressed="false"[^>]*hidden/);
});

test("S2: a scroll e mouse fermi la UI ha animazioni continue CSS, che il moto ridotto spegne", () => {
  assert.ok((css.match(/animation:[^;]*infinite/g) ?? []).length >= 5, "animazioni infinite della shell");
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
});

test("nessun colore fuori dai token e nessun host terzo negli stili", () => {
  const foglio = (n) => readFileSync(new URL(`../src/styles/${n}`, import.meta.url), "utf8");
  const pannelliCss = foglio("pannelli.css");
  const pagineCss = foglio("pagine-interne.css");
  for (const [nome, testo] of [["vetrina.css", css], ["pannelli.css", pannelliCss], ["pagine-interne.css", pagineCss]]) {
    // #000 nelle maschere è opacità piena, non un colore; gli id di selettori (#cv) non sono valori
    const colori = testo.replace(/mask-image:[^;]+;/g, "").match(/:[^;{}]*#[0-9a-fA-F]{3,8}\b[^;{}]*;/g) ?? [];
    assert.deepEqual(colori, [], `${nome}: colori esadecimali solo in tokens.css`);
    assert.ok(!/https?:\/\//.test(testo), `${nome}: nessun URL esterno negli stili`);
  }
  assert.match(pagineCss, /@media print/);
  // minimo per foglio: garantisce che il controllo sulle proprietà animate non giri a vuoto
  for (const [nome, testo, minimo] of [["pannelli.css", pannelliCss, 2], ["pagine-interne.css", pagineCss, 1]]) {
    assert.match(testo, /@media \(prefers-reduced-motion: reduce\)/, nome);
    const kf = [...testo.matchAll(/@keyframes\s+[^{]+\{([\s\S]*?\})\s*\}/g)].map((m) => m[1]);
    assert.ok(kf.length >= minimo, `keyframe presenti in ${nome}`);
    for (const p of kf.flatMap((k) => [...k.matchAll(/[{;]\s*([a-z-]+)\s*:/g)].map((m) => m[1]))) {
      assert.ok(["transform", "opacity", "stroke-dashoffset"].includes(p), `${nome}: proprietà animata non ammessa: ${p}`);
    }
  }
});

test("tutte le pagine dedicate delle cinque aree esistono nelle due lingue con contenuti da contenuti/", () => {
  // Insight da src/content/insight (P-06): stesso slug nelle due lingue, titolo dal frontmatter.
  const dirInsight = new URL("../src/content/insight/", import.meta.url);
  const slugs = readdirSync(new URL("en/", dirInsight)).filter((f) => f.endsWith(".mdx")).map((f) => f.slice(0, -4));
  assert.ok(slugs.length >= 4, "almeno quattro insight");
  const titoloInsight = (lingua, slug) =>
    readFileSync(new URL(`${lingua}/${slug}.mdx`, dirInsight), "utf8").match(/^titolo: "(.*)"$/m)[1];
  const macchine = JSON.parse(readFileSync(new URL("../../../contenuti/nomi-pubblici.json", import.meta.url))).macchine;
  const cvEn = JSON.parse(readFileSync(new URL("../../../contenuti/cv.en.json", import.meta.url)));
  const cvIt = JSON.parse(readFileSync(new URL("../../../contenuti/cv.it.json", import.meta.url)));

  for (const [lingua, cv] of [["en", cvEn], ["it", cvIt]]) {
    const insightIdx = leggi(`${lingua}/insight/index.html`);
    assert.match(insightIdx, new RegExp(`<html lang="${lingua}"`));
    for (const slug of slugs) {
      assert.ok(insightIdx.includes(`/${lingua}/insight/${slug}/`), `${lingua} indice insight link a ${slug}`);
      const pagina = leggi(`${lingua}/insight/${slug}/index.html`);
      assert.ok(pagina.includes(titoloInsight(lingua, slug)), `${lingua}/insight/${slug}: titolo presente`);
      assert.match(pagina, /data-diagramma=/, `${lingua}/insight/${slug}: diagramma presente`);
      assert.match(pagina, /class="insight-corpo"/, `${lingua}/insight/${slug}: corpo MDX presente`);
      assert.match(pagina, /class="insight-fonti"/, `${lingua}/insight/${slug}: fonti presenti`);
    }

    const fatto = leggi(lingua === "en" ? "en/how-it-is-made/index.html" : "it/come-e-fatto/index.html");
    assert.equal((fatto.match(/<figure>/g) ?? []).length, 4, `${lingua} come è fatto: quattro confronti`);
    assert.ok(insightIdx.includes(lingua === "en" ? "/en/how-it-is-made/" : "/it/come-e-fatto/"), `${lingua}: link al come è fatto`);

    const infra = leggi(`${lingua}/infrastruttura/index.html`);
    for (const m of macchine) {
      assert.ok(infra.includes(m.nome[lingua]), `${lingua}/infrastruttura: macchina ${m.id}`);
    }
    assert.match(infra, /data-vivo-contenitore/, `${lingua}/infrastruttura: zona dati vivi`);

    const pagCv = leggi(`${lingua}/cv/index.html`);
    assert.ok(pagCv.includes(cv.sintesi.slice(0, 40)), `${lingua}/cv: sintesi`);
    assert.ok(pagCv.includes(cv.email), `${lingua}/cv: email`);
    assert.match(pagCv, /data-stampa-cv/, `${lingua}/cv: pulsante stampa`);

    const contatti = leggi(`${lingua}/contatti/index.html`);
    assert.match(contatti, /method="POST" action="\/invia"/, `${lingua}/contatti: form POST /invia`);
    assert.match(contatti, /name="sito_web"/, `${lingua}/contatti: campo esca sito_web`);
    assert.match(contatti, /name="messaggio"[^>]*maxlength="5000"/, `${lingua}/contatti: max 5000`);
  }
});

test("home e /racconto/ includono i pannelli di tutte e cinque le aree", () => {
  for (const pagina of ["index.html", "it/index.html", "racconto/index.html"]) {
    const html = leggi(pagina);
    for (const area of ["prodotti", "insight", "infrastruttura", "cv", "contatti"]) {
      assert.match(html, new RegExp(`<section id="${area}">`), `${pagina}: pannello ${area}`);
    }
  }
});

test("registro «cosa sto costruendo»: /en/now/ e /it/ora/ con la prima voce da contenuti/registro.json, solo data", () => {
  const registro = JSON.parse(readFileSync(new URL("../../../contenuti/registro.json", import.meta.url)));
  const prima = [...registro].sort((a, b) => b.data.localeCompare(a.data))[0];
  for (const [pagina, lingua] of [["en/now/index.html", "en"], ["it/ora/index.html", "it"]]) {
    const html = leggi(pagina);
    assert.match(html, new RegExp(`<html lang="${lingua}"`));
    assert.ok(html.includes(`<time datetime="${prima.data}">`), `${pagina}: data della prima voce`);
    assert.ok(html.includes(prima.testo[lingua]), `${pagina}: testo della prima voce`);
  }
  const sitemap = leggi("sitemap.xml");
  assert.ok(sitemap.includes("/en/now/") && sitemap.includes("/it/ora/"), "sitemap: le due rotte");
});
