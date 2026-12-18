#!/usr/bin/env bash
# Pipeline degli asset 3D: asset.sh <in.glb> <tappa> | asset.sh --controlla [tappa...] | asset.sh --prova
# Meshopt sempre; texture KTX2 (ETC1S) se `toktx` c'è, altrimenti WebP (dichiarato nel manifest).
# Manifest per tappa: storia/tappe/<tappa>/manifest.json. Budget: storia/budget.json (prima_tappa_mb).
set -euo pipefail
cd "$(dirname "$0")/.."
GT=node_modules/.bin/gltf-transform

controlla() {
  node --input-type=module - "$@" <<'J'
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
const b = JSON.parse(readFileSync('storia/budget.json'));
const tappe = process.argv.slice(2).length ? process.argv.slice(2)
  : readdirSync('storia/tappe').filter((t) => existsSync(`storia/tappe/${t}/manifest.json`));
let rosso = 0;
for (const t of tappe) {
  const m = JSON.parse(readFileSync(`storia/tappe/${t}/manifest.json`));
  let tot = 0;
  for (const f of m.file) {
    const p = `storia/tappe/${t}/asset/${f.nome}`;
    if (!existsSync(p) || statSync(p).size !== f.byte || createHash('sha256').update(readFileSync(p)).digest('hex') !== f.sha256) { console.error(`${t}: ${f.nome} non coincide col manifest`); rosso = 1; }
    tot += f.byte;
  }
  const lim = b.prima_tappa_mb * 1048576;
  if (tot > lim) { console.error(`${t}: ${tot} byte oltre il budget di ${lim}`); rosso = 1; }
  else console.log(`${t}: ${m.file.length} asset, ${tot} byte (budget ${lim}) ok`);
}
process.exit(rosso);
J
}

if [ "${1:-}" = "--controlla" ]; then shift; controlla "$@"; exit; fi
if [ "${1:-}" = "--prova" ]; then
  d=$(mktemp -d); trap 'rm -rf "$d"' EXIT
  node scripts/asset-fixture.mjs "$d/fixture.glb" && "$0" "$d/fixture.glb" prova-pipeline && controlla prova-pipeline; exit
fi
[ $# = 2 ] || { echo "uso: asset.sh <in.glb> <tappa> | --controlla [tappa...] | --prova" >&2; exit 2; }
in=$1; t=$2; nome=$(basename "$in")
dir=storia/tappe/$t/asset; mkdir -p "$dir"
if command -v toktx >/dev/null; then tex=ktx2; else tex=webp; fi
"$GT" optimize "$in" "$dir/$nome" --compress meshopt --texture-compress "$tex" >/dev/null
node --input-type=module - "$t" "$tex" <<'J'
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
const [t, tex] = process.argv.slice(2);
const dir = `storia/tappe/${t}/asset`;
const file = readdirSync(dir).sort().map((nome) => ({ nome, byte: statSync(`${dir}/${nome}`).size, sha256: createHash('sha256').update(readFileSync(`${dir}/${nome}`)).digest('hex') }));
writeFileSync(`storia/tappe/${t}/manifest.json`, JSON.stringify({ tappa: t, geometria: 'meshopt', texture: tex, file }, null, 2) + '\n');
J
echo "$t: $nome ($tex)"
