# Template dei siti dei clienti (Astro statico, it/en)

Un sito nuovo = cambiare `src/dati/sito.json` (nome, indirizzo, orari, testi it/en, sezioni attive, `accento`,
`workerModulo`, `turnstileChiave`, `noindex`) e le foto in `src/assets/` (nomi citati dal JSON; `mappa.jpg` è la
mappa statica: sostituirla con uno screenshot di OpenStreetMap). Le foto d'esempio sono segnaposto generati.
Font locali in `public/fonts/` (Fraunces, Inter: OFL, licenze accanto). Nessuna richiesta a terzi al caricamento;
Turnstile si carica solo quando si tocca un modulo. Anteprima: `noindex: true`.

    pnpm install && pnpm build        # dist/
    strumenti/siti/collauda-sito.sh siti/base [--eaa]   # dalla root di Ergon

`docs/mockup/`: mockup di partenza (Antigravity), non vincolante.
