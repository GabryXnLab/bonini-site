#!/usr/bin/env bash
# Build, test e scanner di build-kit su ogni dist/. Opzioni: --full, --servizi (per ora senza effetto aggiuntivo).
set -euo pipefail
cd "$(dirname "$0")/.."
FULL=0; SERVIZI=0
for a in "$@"; do case "$a" in --full) FULL=1;; --servizi) SERVIZI=1;; *) echo "opzione sconosciuta: $a" >&2; exit 2;; esac; done

scripts/copia-demo-moduli.sh
pnpm -r build
pnpm -r test
node scripts/controlla-contenuti.mjs --offline
node scripts/controlla-insight.mjs
# gli stessi divieti di prova-produzione.sh, prima del deploy: il 2026-12-24 «Aggiornata il» sembrava «nata il» solo a sito pubblicato
node scripts/controlla-contenuti.mjs --html apps/vetrina/dist
node scripts/controlla-insight.mjs --html apps/vetrina/dist
scripts/asset.sh --prova
scripts/asset.sh --controlla
# Dati vivi (DATI-VIVI.md): controlli 1-5 sulle demo, 7 il Worker non chiama nessun altro host.
for f in packages/vivo/demo/*.json; do node scripts/controlla-vivo.mjs --offline "$f" >/dev/null; done
if grep -nE '\bfetch\s*\(' packages/vivo/worker/src/*.ts; then echo "il Worker dei dati vivi chiama un host" >&2; exit 1; fi

find apps packages -name dist -type d -not -path '*/node_modules/*' -print0 | xargs -0 -r scripts/scansiona.sh
[ "$FULL" = 0 ] || scripts/prova-redirect.sh --locale
[ "$FULL" = 0 ] || scripts/prova-vivo-locale.sh
# Gli stati dipendono dall'istantanea che la build incorpora (quella locale del compositore): prima si prova il caso tutto
# sconosciuto con la demo, poi quello vero, così dist/ resta costruita coi dati veri.
misura() { uv run -q --project ~/repos/ergon/strumenti python scripts/misura.py apps/vetrina --limiti sito --stati; }
if [ "$FULL" = 1 ]; then
  VIVO_ISTANTANEA="$PWD/packages/vivo/demo/sconosciuta.json" pnpm --filter vetrina build >/dev/null
  misura
  pnpm --filter vetrina build >/dev/null
  misura
fi
if [ "$SERVIZI" = 1 ]; then
  ~/repos/ergon/strumenti/siti/collauda-sito.sh apps/servizi --eaa
  scripts/prova-modulo.sh
fi
echo "verify ok"
