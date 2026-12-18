#!/usr/bin/env bash
# Rigenera i PDF pubblici del CV (en, it) da contenuti/cv.*.json in apps/vetrina/public/cv/.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p apps/vetrina/public/cv
for l in en it; do
  SOURCE_DATE_EPOCH=0 typst compile --input "dati=cv.$l.json" contenuti/cv.typ "apps/vetrina/public/cv/gabriele-bonini-cv.$l.pdf" --root .
done
