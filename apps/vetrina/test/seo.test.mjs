import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { linkLingue, jsonLd, SITO } from "../src/seo.mjs";

const cv = { nome: "A B", zona: "Z", github: "https://github.com/x" };

test("hreflang: en, it e x-default; x-default della home è `/`", () => {
  const h = linkLingue({ percorsoEn: "/en/", percorsoIt: "/it/", home: true });
  assert.deepEqual(h.map((l) => [l.hreflang, l.href]), [
    ["en", `${SITO}/en/`], ["it", `${SITO}/it/`], ["x-default", `${SITO}/`],
  ]);
  const c = linkLingue({ percorsoEn: "/en/cv/", percorsoIt: "/it/cv/" });
  assert.equal(c[2].href, `${SITO}/en/cv/`);
});

test("dati strutturati: Person in home, ProfilePage con Person nel CV, nessuna email", () => {
  assert.equal(jsonLd({ cv, ruolo: "r", lingua: "en", tipo: "home" })["@type"], "Person");
  const p = jsonLd({ cv, ruolo: "r", lingua: "it", tipo: "cv", urlPagina: `${SITO}/it/cv/` });
  assert.equal(p["@type"], "ProfilePage");
  assert.equal(p.mainEntity["@type"], "Person");
  assert.ok(!JSON.stringify(p).includes("@") || !/mailto|\w@\w/.test(JSON.stringify(p).replace(/"@[a-z]+"/g, "")));
});

test("_redirects: solo 301, nessuna regola su `/`, `/en/`, `/it/`", () => {
  const righe = readFileSync(new URL("../public/_redirects", import.meta.url), "utf8")
    .split("\n").filter((l) => l && !l.startsWith("#")).map((l) => l.split(/\s+/));
  assert.ok(righe.length >= 6);
  for (const [da, , cod] of righe) {
    assert.equal(cod, "301");
    assert.ok(!["/", "/en/", "/it/", "/en", "/it"].includes(da), `${da} non si reindirizza`);
  }
});
