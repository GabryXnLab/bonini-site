import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dist = join(dirname(fileURLToPath(import.meta.url)), "..", "dist");
const pagine = ["it/moduli/index.html", "en/modules/index.html"];

test("pagine moduli: nessun prezzo (cifra seguita da € o euro, o € seguito da cifra)", () => {
  for (const rel of pagine) {
    const html = readFileSync(join(dist, rel), "utf8");
    const testo = html.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<style[\s\S]*?<\/style>/g, " ");
    assert.ok(!/\d[\d.,\s]*(?:€|&euro;|&#8364;|euro\b|eur\b)/i.test(testo), `cifra con € o euro in ${rel}`);
    assert.ok(!/(?:€|&euro;)\s*\d/i.test(testo), `€ seguito da cifra in ${rel}`);
  }
});

test("pagine moduli: hreflang, sitemap, link alle tre demo, nessun peso 3D al caricamento", () => {
  for (const rel of pagine) {
    const html = readFileSync(join(dist, rel), "utf8");
    for (const h of ["it", "en", "x-default"]) assert.ok(html.includes(`hreflang="${h}"`), `${h} in ${rel}`);
    for (const d of ["oggetto", "tour", "racconto", "chissadove"]) assert.ok(html.includes(`href="/demo/${d}/"`), `${d} in ${rel}`);
    assert.ok(!/<iframe|<canvas|<model-viewer|three\.module|skene-/i.test(html), `3D al caricamento in ${rel}`);
    assert.ok(html.includes('href="#contatti"'), `CTA verso il modulo in ${rel}`);
  }
  const sitemap = readFileSync(join(dist, "sitemap.xml"), "utf8");
  assert.ok(sitemap.includes("/it/moduli/") && sitemap.includes("/en/modules/"));
});

test("demo copiate in dist/demo (scripts/copia-demo-moduli.sh) con l'entrata di ogni modulo", () => {
  for (const d of ["oggetto", "tour", "racconto", "chissadove"]) {
    const dir = join(dist, "demo", d);
    assert.ok(existsSync(join(dir, "index.html")), `manca demo/${d}/index.html: lancia scripts/copia-demo-moduli.sh e ricostruisci`);
    assert.ok(readdirSync(dir).some((f) => f.endsWith(".js")), `nessun JS in demo/${d}`);
    const html = readFileSync(join(dir, "index.html"), "utf8");
    assert.ok(!/\.\.\//.test(html), `percorsi relativi fuori cartella in demo/${d}`);
  }
});
