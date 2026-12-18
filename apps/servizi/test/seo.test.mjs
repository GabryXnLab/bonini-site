import { test } from "node:test";
import assert from "node:assert/strict";
import { ROTTE, dati, percorso } from "../src/lib/dati.mjs";
import { SITO, canonicalUrl, jsonLd, linkLingue } from "../src/seo.mjs";

test("rotte e prefissi: tutte le rotte it/en richieste esistono", () => {
  assert.equal(percorso("it", "home"), "/it/");
  assert.equal(percorso("en", "home"), "/en/");
  assert.equal(percorso("it", "a-distanza"), "/it/a-distanza/");
  assert.equal(percorso("en", "a-distanza"), "/en/remote/");
  assert.equal(percorso("it", "temi"), "/it/temi/");
  assert.equal(percorso("en", "temi"), "/en/themes/");
  assert.equal(percorso("it", "privacy"), "/it/privacy/");
  assert.equal(percorso("en", "privacy"), "/en/privacy/");
  assert.equal(percorso("it", "moduli"), "/it/moduli/");
  assert.equal(percorso("en", "moduli"), "/en/modules/");
  assert.equal(Object.keys(ROTTE).length, 5);
});

test("hreflang con x-default e canonicalUrl", () => {
  const home = linkLingue("home");
  assert.deepEqual(
    home.map((l) => [l.hreflang, l.href]),
    [
      ["it", `${SITO}/it/`],
      ["en", `${SITO}/en/`],
      ["x-default", `${SITO}/`],
    ],
  );

  const temi = linkLingue("temi");
  assert.deepEqual(
    temi.map((l) => [l.hreflang, l.href]),
    [
      ["it", `${SITO}/it/temi/`],
      ["en", `${SITO}/en/themes/`],
      ["x-default", `${SITO}/en/themes/`],
    ],
  );

  assert.equal(canonicalUrl("/it/privacy/"), `${SITO}/it/privacy/`);
});

test("nessun prezzo visibile: mostraPrezzi è false e JSON-LD non espone email", () => {
  assert.equal(dati.sito.mostraPrezzi, false);
  const ldHome = jsonLd({ lingua: "it", pagina: "home" });
  assert.equal(ldHome["@type"], "ProfessionalService");
  assert.ok(!JSON.stringify(ldHome).includes("@metisnet.dev"));
  const ldSub = jsonLd({ lingua: "en", pagina: "temi" });
  assert.equal(ldSub["@type"], "WebPage");
  assert.equal(ldSub.inLanguage, "en");
});
