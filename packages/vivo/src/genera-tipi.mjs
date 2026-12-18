import { readFileSync, writeFileSync } from "node:fs";
import { compile } from "json-schema-to-typescript";

const schema = JSON.parse(
  readFileSync(new URL("../schema/istantanea.schema.json", import.meta.url), "utf8"),
);
const ts = await compile(schema, "Istantanea", {
  bannerComment: "/* Generato da schema/istantanea.schema.json con `pnpm --filter vivo genera`. Non modificare. */",
  additionalProperties: false, ignoreMinAndMaxItems: true,
  format: false,
});
writeFileSync(new URL("./tipi.d.ts", import.meta.url), ts);
