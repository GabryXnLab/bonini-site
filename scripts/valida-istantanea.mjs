#!/usr/bin/env node
// Uso: node scripts/valida-istantanea.mjs <file.json|->  (- = stdin; esce 1 se non valida, 2 se illeggibile)
import { readFileSync } from "node:fs";
import { validaIstantanea } from "../packages/vivo/src/valida.mjs";

const file = process.argv[2];
if (!file) {
  console.error("uso: valida-istantanea.mjs <file.json|->");
  process.exit(2);
}
let dati;
try {
  dati = JSON.parse(readFileSync(file === "-" ? 0 : file, "utf8"));
} catch (e) {
  console.error(`${file}: illeggibile (${e.message})`);
  process.exit(2);
}
const errori = validaIstantanea(dati);
if (errori.length) {
  console.error(`${file}: NON valida`);
  for (const e of errori.slice(0, 20)) console.error(`  ${e}`);
  process.exit(1);
}
console.log(`${file}: valida`);
