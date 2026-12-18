import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

import { SITO, SITO_PERSONALE } from "../src/lib/sito.mjs";
import {
  canonicalArticolo,
  filtraArticoli,
  hostDiscussione,
  raccogliTag,
  tempoLetturaMinuti,
} from "../src/lib/posts.mjs";
import { costruisciJsonFeed, costruisciRss } from "../src/lib/feeds.mjs";
import { OG_ALTEZZA, OG_LARGHEZZA, avvolgiTesto, renderizzaPngOg } from "../src/lib/og.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const DIST = join(ROOT, "dist");

function elencaFile(dir) {
  const risultati = [];
  if (!existsSync(dir)) return risultati;
  for (const voce of readdirSync(dir, { withFileTypes: true })) {
    const percorso = join(dir, voce.name);
    if (voce.isDirectory()) {
      risultati.push(...elencaFile(percorso));
    } else {
      risultati.push(percorso);
    }
  }
  return risultati;
}

const CAMPIONE = [
  {
    id: "pubblicato-vecchio.mdx",
    body: "Word ".repeat(440),
    data: {
      titolo: "Measuring CI & Cache <Performance>",
      descrizione: "Benchmarks on local caches & builds.",
      data: new Date("2026-11-10T00:00:00Z"),
      tag: ["ci", "builds"],
      draft: false,
    },
  },
  {
    id: "pubblicato-nuovo.md",
    body: "Word ".repeat(220),
    data: {
      titolo: "Agent Harness Rules",
      descrizione: "How hooks stop unsafe tool calls.",
      data: new Date("2026-12-01T00:00:00Z"),
      aggiornata: new Date("2026-12-03T00:00:00Z"),
      tag: ["agents", "ci"],
      draft: false,
      discussione: "https://github.com/GabryXnLab/example/discussions/1",
      canonical: "https://example.org/original-post/",
    },
  },
  {
    id: "bozza-segreta.mdx",
    body: "Draft body",
    data: {
      titolo: "Unpublished Draft",
      descrizione: "Never in production.",
      data: new Date("2026-12-15T00:00:00Z"),
      tag: ["secret"],
      draft: true,
    },
  },
];

test("filtraArticoli esclude le bozze per default e ordina dal più recente", () => {
  const pub = filtraArticoli(CAMPIONE);
  assert.deepEqual(
    pub.map((v) => v.id),
    ["pubblicato-nuovo.md", "pubblicato-vecchio.mdx"],
  );

  const tutti = filtraArticoli(CAMPIONE, { includiBozze: true });
  assert.equal(tutti.length, 3);
  assert.equal(tutti[0].id, "bozza-segreta.mdx");
});

test("canonicalArticolo usa il blog di default e rispetta override esplicito", () => {
  assert.equal(
    canonicalArticolo(CAMPIONE[0], SITO),
    `${SITO}/posts/pubblicato-vecchio/`,
  );
  assert.equal(
    canonicalArticolo(CAMPIONE[1], SITO),
    "https://example.org/original-post/",
  );
});

test("tempoLetturaMinuti, raccogliTag e hostDiscussione", () => {
  assert.equal(tempoLetturaMinuti(CAMPIONE[0].body), 2);
  assert.equal(tempoLetturaMinuti(""), 1);
  assert.deepEqual(raccogliTag(filtraArticoli(CAMPIONE)), [
    { tag: "ci", conteggio: 2 },
    { tag: "agents", conteggio: 1 },
    { tag: "builds", conteggio: 1 },
  ]);
  assert.equal(hostDiscussione("https://www.dev.to/gabry/post"), "dev.to");
});

test("costruisciRss e costruisciJsonFeed escludono bozze e includono discussione solo se presente", () => {
  const rss = costruisciRss(CAMPIONE, SITO);
  assert.match(rss, /<rss version="2\.0"/);
  assert.match(rss, /Measuring CI &amp; Cache &lt;Performance&gt;/);
  assert.match(rss, /<comments>https:\/\/github\.com\/GabryXnLab\/example\/discussions\/1<\/comments>/);
  assert.ok(!rss.includes("Unpublished Draft"), "le bozze non devono entrare in RSS");

  const json = costruisciJsonFeed(CAMPIONE, SITO);
  assert.equal(json.version, "https://jsonfeed.org/version/1.1");
  assert.equal(json.home_page_url, `${SITO}/`);
  assert.equal(json.feed_url, `${SITO}/feed.json`);
  assert.equal(json.items.length, 2);
  assert.equal(json.items[0].external_url, "https://github.com/GabryXnLab/example/discussions/1");
  assert.equal(json.items[0].date_modified, "2026-12-03T00:00:00.000Z");
  assert.equal(json.items[0].image, `${SITO}/og/pubblicato-nuovo.png`);
  assert.equal("external_url" in json.items[1], false);
  assert.ok(!JSON.stringify(json).includes("Unpublished Draft"), "le bozze non devono entrare in JSON Feed");
});

test("renderizzaPngOg produce un PNG valido 1200x630 in locale", async () => {
  const righe = avvolgiTesto("A very long technical article headline about deterministic builds on ARM64", 28, 3);
  assert.ok(righe.length >= 2 && righe.length <= 3);

  const png = await renderizzaPngOg({
    titolo: "Measuring Local Build Caches on Self-Hosted ARM64 Runners",
    descrizione: "Cold vs warm timing breakdowns with reproducible scripts and zero cloud cache spend.",
    data: "2026-12-15",
    tag: ["ci", "build-systems", "arm64"],
  });

  // Firma PNG
  assert.deepEqual([...png.slice(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const meta = await sharp(png).metadata();
  assert.equal(meta.format, "png");
  assert.equal(meta.width, OG_LARGHEZZA);
  assert.equal(meta.height, OG_ALTEZZA);
});

test("stili: nessun colore esadecimale fuori da tokens.css", () => {
  for (const nome of ["base.css", "schermate.css", "prosa.css"]) {
    const css = readFileSync(join(ROOT, "src/styles", nome), "utf8");
    const matches = css.match(/#[0-9a-fA-F]{3,8}\b/g);
    assert.equal(matches, null, `${nome} contiene esadecimali fuori da tokens.css: ${matches}`);
  }
});

test("build dist/: RSS, JSON Feed 1.1, sitemap, robots.txt, OG PNG 1200x630", async () => {
  assert.ok(existsSync(DIST), "dist/ deve esistere prima dei test (esegui pnpm --filter blog build)");

  const rssPath = join(DIST, "rss.xml");
  const jsonPath = join(DIST, "feed.json");
  const robotsPath = join(DIST, "robots.txt");
  const sitemapIndexPath = join(DIST, "sitemap-index.xml");
  const sitemapPath = join(DIST, "sitemap.xml");
  const ogBlogPath = join(DIST, "og/blog.png");

  for (const p of [rssPath, jsonPath, robotsPath, sitemapIndexPath, sitemapPath, ogBlogPath]) {
    assert.ok(existsSync(p), `manca ${p}`);
    assert.ok(statSync(p).size > 0, `${p} è vuoto`);
  }

  const rss = readFileSync(rssPath, "utf8");
  assert.match(rss, /<rss version="2\.0"/);
  assert.match(rss, /https:\/\/blog\.bonini\.metisnet\.dev\/rss\.xml/);

  const json = JSON.parse(readFileSync(jsonPath, "utf8"));
  assert.equal(json.version, "https://jsonfeed.org/version/1.1");
  assert.equal(json.feed_url, `${SITO}/feed.json`);
  assert.equal(json.home_page_url, `${SITO}/`);
  assert.ok(Array.isArray(json.items));

  const robots = readFileSync(robotsPath, "utf8");
  assert.match(robots, /Sitemap: https:\/\/blog\.bonini\.metisnet\.dev\/sitemap-index\.xml/);

  const sitemapIndex = readFileSync(sitemapIndexPath, "utf8");
  assert.match(sitemapIndex, /https:\/\/blog\.bonini\.metisnet\.dev\/sitemap\.xml/);

  const sitemap = readFileSync(sitemapPath, "utf8");
  assert.match(sitemap, /<loc>https:\/\/blog\.bonini\.metisnet\.dev\/<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/blog\.bonini\.metisnet\.dev\/feeds\/<\/loc>/);

  const ogMeta = await sharp(readFileSync(ogBlogPath)).metadata();
  assert.equal(ogMeta.format, "png");
  assert.equal(ogMeta.width, 1200);
  assert.equal(ogMeta.height, 630);
});

test("build dist/: nessuna bozza (draft: true) presente nella build", () => {
  assert.ok(!existsSync(join(DIST, "posts/example-draft")), "la pagina della bozza non deve esistere in dist/");
  assert.ok(!existsSync(join(DIST, "og/example-draft.png")), "l'OG della bozza non deve esistere in dist/");
  // «agents» è un tag della sola bozza: gli altri sono degli articoli pubblicati.
  assert.ok(!existsSync(join(DIST, "tags/agents")), "nessuna pagina tag orfana da bozze in dist/");
  assert.ok(!existsSync(join(DIST, "dev-assets")), "nessun asset solo-dev deve esistere in dist/");

  for (const f of elencaFile(DIST)) {
    assert.ok(!f.includes("example-draft") && !f.includes("example-pipeline"), `asset bozza trovato in dist/: ${f}`);
  }

  const fileTesto = elencaFile(DIST).filter((f) => /\.(html|xml|json|txt)$/i.test(f));
  for (const f of fileTesto) {
    const contenuto = readFileSync(f, "utf8");
    assert.ok(!contenuto.includes("example-draft"), `${f} contiene riferimenti alla bozza`);
    assert.ok(!contenuto.includes("Placeholder Draft"), `${f} contiene il titolo della bozza`);
  }
});

test("build dist/: canonical su ogni pagina HTML, link al sito personale, zero CDN o JS client", () => {
  const htmlFiles = elencaFile(DIST).filter((f) => f.endsWith(".html"));
  assert.ok(htmlFiles.length >= 3, "attese almeno /, /feeds/, /404.html");

  for (const f of htmlFiles) {
    const html = readFileSync(f, "utf8");
    assert.match(
      html,
      /<link rel="canonical" href="https:\/\/blog\.bonini\.metisnet\.dev\/[^"]*"\s*\/?>/,
      `manca link canonical valido in ${f}`,
    );
    assert.ok(html.includes(SITO_PERSONALE), `manca il link al sito personale in ${f}`);
    assert.ok(!/https?:\/\/fonts\.googleapis\.com/i.test(html), `CDN font esterno in ${f}`);
    assert.ok(!/<script(?![^>]*application\/ld\+json)/i.test(html), `script JS client trovato in ${f}`);
  }
});
