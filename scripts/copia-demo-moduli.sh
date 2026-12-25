#!/usr/bin/env bash
# Copia le demo dei moduli 3D di skene (~/repos/skene/demos/{oggetto,tour,racconto,chissadove}) in apps/servizi/public/demo/.
# Se una dist/ manca o è più vecchia dei sorgenti della demo la ricostruisce. public/demo/ è ignorata da git
# (~7,6 MB): si rigenera con questo script, che assembla-storia.sh e verify.sh lanciano da soli.
set -euo pipefail
radice="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
skene="${SKENE_DIR:-$HOME/repos/skene}"
out="$radice/apps/servizi/public/demo"
rm -rf "$out"
for d in oggetto tour racconto chissadove; do
  src="$skene/demos/$d"
  test -d "$src" || { echo "manca $src" >&2; exit 1; }
  vecchio="$(ls -tr "$src"/dist/* 2>/dev/null | head -1 || true)"  # il file più vecchio della dist
  if [ -z "$vecchio" ] || [ -n "$(find "$src/html" "$src/comune" "$src/costruisci.mjs" -newer "$vecchio" -type f 2>/dev/null | head -1)" ]; then
    echo "ricostruisco la demo $d"
    (cd "$src" && pnpm run build >/dev/null)
  fi
  mkdir -p "$out/$d"
  cp -r "$src/dist/." "$out/$d/"
  rm -f "$out/$d/meta.json"
  if [ -d "$src/comune" ]; then
    # la pagina della demo sta in html/ e guarda ../dist e ../comune: qui tutto è nella stessa cartella
    sed -e 's#\.\./dist/#./#g' -e 's#\.\./comune/#./#g' "$src/html/index.html" > "$out/$d/index.html"
    cp "$src"/comune/* "$out/$d/"
  fi
  test -s "$out/$d/index.html"
done
du -sh "$out"
