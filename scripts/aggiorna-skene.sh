#!/usr/bin/env bash
# Il sito consuma skene (~/repos/skene, GabryXnLab/skene) a una versione taggata, come archivio di `pnpm pack` in
# vendor/: niente registro né token in CI. Uso: scripts/aggiorna-skene.sh v0.1.0 (il tag deve esistere).
set -euo pipefail
tag=${1:?uso: aggiorna-skene.sh v<x.y.z>}
lib=${SKENE_DIR:-$HOME/repos/skene}
cd "$(dirname "$0")/.."
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
git -C "$lib" archive "$tag" packages/core | tar -x -C "$tmp"
versione=$(node -p "require('$tmp/packages/core/package.json').version")
[ "v$versione" = "$tag" ] || { echo "aggiorna-skene: il tag $tag ha la versione $versione" >&2; exit 1; }
rm -f vendor/skene-*.tgz
(cd "$tmp/packages/core" && pnpm pack --pack-destination "$OLDPWD/vendor" >/dev/null)
node -e 'const f=require("fs"),p="apps/vetrina/package.json",d=JSON.parse(f.readFileSync(p));d.dependencies.skene="file:../../vendor/skene-"+process.argv[1]+".tgz";f.writeFileSync(p,JSON.stringify(d,null,2)+"\n")' "$versione"
printf '{"nome": "skene", "versione": "%s"}\n' "$versione" > storia/libreria.json
pnpm install >/dev/null
echo "aggiorna-skene: skene $versione in vendor/, apps/vetrina e storia/libreria.json aggiornati"
