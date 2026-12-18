import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dist = join(dirname(fileURLToPath(import.meta.url)), "..", "dist");

test("dist/ contiene tutte le rotte richieste e i file SEO", () => {
  const attesi = [
    "index.html",
    "it/index.html",
    "en/index.html",
    "it/a-distanza/index.html",
    "en/remote/index.html",
    "it/temi/index.html",
    "en/themes/index.html",
    "it/privacy/index.html",
    "en/privacy/index.html",
    "sitemap.xml",
    "sitemap-index.xml",
    "robots.txt",
    "favicon.svg",
  ];
  for (const rel of attesi) {
    assert.ok(existsSync(join(dist, rel)), `Manca in dist/: ${rel}`);
  }
});

test("gateway /: senza JS redirect né meta refresh, con hreflang it/en/x-default e link privacy", () => {
  const html = readFileSync(join(dist, "index.html"), "utf8");
  assert.ok(!/http-equiv=["']refresh["']/i.test(html));
  assert.ok(html.includes('hreflang="it"'));
  assert.ok(html.includes('hreflang="en"'));
  assert.ok(html.includes('hreflang="x-default"'));
  assert.ok(html.includes('/it/privacy/'));
  assert.ok(html.includes('/en/privacy/'));
});

test("nessuno script Turnstile statico al caricamento, nessun three/skene, action=/invia", () => {
  const pkg = JSON.parse(readFileSync(join(dist, "..", "package.json"), "utf8"));
  assert.equal(pkg.dependencies?.three, undefined);
  assert.equal(pkg.dependencies?.skene, undefined);

  for (const rel of ["it/index.html", "en/index.html", "it/a-distanza/index.html", "it/temi/index.html"]) {
    const html = readFileSync(join(dist, rel), "utf8");
    assert.ok(!/<script[^>]+challenges\.cloudflare\.com\/turnstile/i.test(html), `Turnstile non deve essere caricato staticamente in ${rel}`);
    assert.ok(!/packages\/skene|WebGLRenderer|skene/i.test(html), `Vietato skene/WebGL in ${rel}`);
  }
  const homeIt = readFileSync(join(dist, "it/index.html"), "utf8");
  assert.ok(homeIt.includes('action="/invia"'));
  assert.ok(homeIt.includes('name="sito_web"'));
});
