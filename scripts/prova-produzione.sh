#!/usr/bin/env bash
# Prova sul sito pubblicato (V5-01), sola lettura (GET/HEAD) sull'indirizzo dato: anteprima o dominio vivo.
#   scripts/prova-produzione.sh <url di base> [--solo-api] [--senza-modulo] [--modo anteprima|produzione]
# Passi: 1 API dei dati vivi (controlli 1-6 di DATI-VIVI.md); 2 vecchi indirizzi (prova-redirect.sh); 3 pagine, intestazioni
# (X-Robots-Tag, niente cookie né CORS) e moduli nell'HTML servito (prova-pagine.mjs); 4 contenuti e bozze riservate e
# scanner di build-kit sull'HTML scaricato; 5 contratto del modulo di contatto contro `wrangler dev` in MODO=demo
# (prova-modulo.sh: nessuna email vera; manca ~/repos/ergon sul runner, lì --senza-modulo).
# --solo-api fa solo il passo 1. Esce 0 solo se tutti i passi eseguiti sono verdi.
set -euo pipefail
cd "$(dirname "$0")/.."
SOLO_API=0; SENZA_MODULO=0; BASE=; MODO=()
while [ "$#" -gt 0 ]; do case "$1" in
  --solo-api) SOLO_API=1;; --senza-modulo) SENZA_MODULO=1;;
  --modo) MODO=(--modo "${2:?--modo vuole anteprima|produzione}"); shift;;
  -*) echo "opzione sconosciuta: $1" >&2; exit 2;; *) BASE=${1%/};; esac; shift; done
[ -n "$BASE" ] || { echo "uso: prova-produzione.sh <url> [--solo-api] [--senza-modulo] [--modo anteprima|produzione]" >&2; exit 2; }

tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
api="$BASE/api/v1/vivo.json"
codice=$(curl -sS -o "$tmp/corpo" -D "$tmp/intestazioni" -w '%{http_code}' "$api")
[ "$codice" = 200 ] || { echo "✗ $api risponde $codice" >&2; exit 1; }
grep -qi '^content-type: application/json' "$tmp/intestazioni" || { echo "✗ content-type non JSON" >&2; exit 1; }
if grep -qiE '^(set-cookie|access-control-allow-origin):' "$tmp/intestazioni"; then
  echo "✗ Set-Cookie o Access-Control-Allow-Origin nella risposta" >&2; exit 1
fi
# Stesso corpo con parametri qualsiasi: i parametri non devono creare chiavi di cache né risposte diverse.
curl -sS -o "$tmp/con-parametri" "$api?utm_source=prova&v=$RANDOM"
cmp -s "$tmp/corpo" "$tmp/con-parametri" || { echo "✗ corpo diverso con parametri" >&2; exit 1; }
node scripts/controlla-vivo.mjs "$tmp/corpo"
echo "prova-produzione (api): $api ok"
[ "$SOLO_API" = 0 ] || exit 0

echo "== vecchi indirizzi"
scripts/prova-redirect.sh "$BASE" >/dev/null || { scripts/prova-redirect.sh "$BASE" | grep '^KO' >&2 || true; echo "✗ vecchi indirizzi" >&2; exit 1; }
echo "prova-redirect ok"

echo "== pagine e intestazioni"
node scripts/prova-pagine.mjs "$BASE" "$tmp/html" "${MODO[@]}"

echo "== contenuti e scanner sull'HTML servito"
node scripts/controlla-contenuti.mjs --html "$tmp/html"
node scripts/controlla-insight.mjs --html "$tmp/html"
scripts/scansiona.sh "$tmp/html"
echo "scanner ok"

if [ "$SENZA_MODULO" = 1 ]; then echo "== modulo di contatto: saltato (--senza-modulo)"
else echo "== modulo di contatto (wrangler dev, MODO=demo)"; scripts/prova-modulo.sh; fi
echo "prova-produzione ok: $BASE"
