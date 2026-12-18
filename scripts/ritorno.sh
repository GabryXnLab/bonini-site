#!/usr/bin/env bash
# Ritorno di bonini.metisnet.dev al sito dei servizi (tag v1-servizi): costruisce il tag in una cartella temporanea
# (git archive, nessun cambio di ramo) e lo pubblica col suo wrangler.toml.
#   scripts/ritorno.sh [--a-secco]                 build e wrangler --dry-run, nulla viene pubblicato
#   scripts/ritorno.sh --esegui --confermato       pubblica il sito vecchio su bonini.metisnet.dev
#   --riferimento <ref>  (predefinito v1-servizi; a secco, se manca, si ripiega su main e lo si dice)
# Dopo --esegui il ramo main contiene ancora il merge: un push su main che tocchi il sito ripubblicherebbe la vetrina.
# Prima di ogni altro push: git revert -m 1 <merge del passaggio>. servizi.metisnet.dev resta com'è.
set -euo pipefail
cd "$(dirname "$0")/.."
MODO=secco; CONFERMATO=0; RIF=v1-servizi
while [ "$#" -gt 0 ]; do case "$1" in
  --a-secco) MODO=secco;; --esegui) MODO=esegui;; --confermato) CONFERMATO=1;;
  --riferimento) RIF=${2:?}; shift;;
  *) echo "uso: $0 [--a-secco | --esegui --confermato] [--riferimento <ref>]" >&2; exit 2;; esac; shift; done
CREDENZIALI=${CREDENZIALI:-$HOME/secrets/ergon/cloudflare.env}
if ! git rev-parse -q --verify "$RIF^{commit}" >/dev/null; then
  [ "$MODO" = secco ] || { echo "il riferimento $RIF non esiste: --esegui rifiuta" >&2; exit 1; }
  echo "NOTA: $RIF non esiste ancora (si crea con passaggio.sh --esegui): a secco uso main"; RIF=main
fi
if [ "$MODO" = esegui ]; then
  [ "$CONFERMATO" = 1 ] || { echo "rifiuto: manca --confermato" >&2; exit 1; }
  [ -r "$CREDENZIALI" ] || { echo "rifiuto: credenziali illeggibili ($CREDENZIALI)" >&2; exit 1; }
fi
pgrep -af '[w]rangler dev|[w]rangler deploy' >/dev/null && { echo "un altro wrangler è in corso: riprovare dopo" >&2; exit 1; }
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
echo "== estraggo $RIF ($(git rev-parse --short "$RIF^{commit}")) in $tmp/vecchio"
mkdir "$tmp/vecchio"; git archive "$RIF" | tar -x -C "$tmp/vecchio"
cd "$tmp/vecchio"
pnpm install --frozen-lockfile
pnpm build
if [ "$MODO" = secco ]; then
  pnpm exec wrangler deploy --dry-run --outdir "$tmp/o"
  echo "== secco riuscito su $RIF: --esegui pubblicherebbe questo build su bonini.metisnet.dev (wrangler deploy)"
else
  # shellcheck source=/dev/null
  set -a
  # shellcheck source=/dev/null
  . "$CREDENZIALI"
  set +a
  pnpm exec wrangler deploy
  echo "ritorno pubblicato da $RIF; ricordare: git revert -m 1 <merge del passaggio> su main"
fi
