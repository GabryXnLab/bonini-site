import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { fonteIstantanea, leggiIstantaneaBuild } from "../src/components/istantanea-build.mjs";

const demo = (n) => fileURLToPath(new URL(`../../../packages/vivo/demo/${n}`, import.meta.url));

test("ripiego nel build: VIVO_ISTANTANEA prima, poi ultimo.json del compositore", () => {
  assert.equal(fonteIstantanea({ VIVO_ISTANTANEA: "/x.json", VIVO_STATO_DIR: "/s" }), "/x.json");
  assert.equal(fonteIstantanea({ VIVO_STATO_DIR: "/s" }), "/s/ultimo.json");
  assert.equal(leggiIstantaneaBuild({ VIVO_ISTANTANEA: demo("parziale.json") }).stato.gruppi.length, 2);
});

test("ripiego nel build: file assente, rotto o fuori schema = nessun ripiego", () => {
  const dir = mkdtempSync(join(tmpdir(), "ist-"));
  assert.equal(leggiIstantaneaBuild({ VIVO_STATO_DIR: dir }), null);
  writeFileSync(join(dir, "rotto.json"), "{");
  assert.equal(leggiIstantaneaBuild({ VIVO_ISTANTANEA: join(dir, "rotto.json") }), null);
  writeFileSync(join(dir, "fuori.json"), JSON.stringify({ stato: { v: 9 } }));
  assert.equal(leggiIstantaneaBuild({ VIVO_ISTANTANEA: join(dir, "fuori.json") }), null);
});
