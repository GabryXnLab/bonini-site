# DESIGN.md — Sotto la superficie (`apps/vetrina`)

Direzione artistica del racconto 3D a scroll «Sotto la superficie» (tema marino).
Obiettivo percettivo: ingresso calmo e luminoso da «hall» appena sotto il pelo dell'acqua,
progressione continua verso il buio abissale tramite un solo verbo (**scendere**),
e chiusura calda sul fondale. Testo a schermo ridotto al minimo; contenuti completi nei pannelli e nelle pagine.

**Fonti che prevalgono**: `storia/REGIA-2.md` (puntatore, specie, acqua ai confini, budget), poi `storia/storyboard.json`
(camera, criteri), il codice in `src/scena/` e i token in `src/styles/tokens.css`. Il puntatore smuove l'acqua in ogni
tappa; al tocco vale il dito. La vita di fondo (`src/scena/ambiente/`) sta sotto tutte le tappe.

---

## 1. Palette e gestione del gradiente di profondità

### 1.1 Acqua
I colori ai confini fra tappe, per livello di qualità, sono nella tabella di `storia/REGIA-2.md`; le tinte dell'interfaccia
sono i token `--acqua-*`.

> **Anti-banding (obbligatorio)**: sui blu scuri il gradiente a 8 bit fa bande: dithering per pixel. Nessuna tappa
> attraversa un nero piatto uniforme.

### 1.2 Bioluminescenza, accenti di luce e sedimento
- **Finestra di Snell e caustiche (`soglia`)**: `#FFF8E7` (nucleo sole), `#D9F6F4` (creste d'onda), `#99E2E8` (raggi additivi morbidi).
- **Lumi navigabili (`soglia`)**: `#7EE8FA` (nucleo), `#22D3EE` (alone radiale).
- **Famiglia sculture (`crepuscolo`) e Medusa (`medusa`)**:
  - Bordo Fresnel primario (ciano-acqua): `#7EE8FA` → `#22D3EE`
  - Canali interni / fascia seconda armonica (viola bioluminescente): `#A78BFA` → `#8B5CF6`
- **Infrastruttura (`notte`)**:
  - Nucleo macchine (caldo): `#FFF1D6` (centro), `#FFB86B` (alone `1.5 m`)
  - Gusci orbitali e filamenti: `#22D3EE` @ `0.20` intensità
  - Impulsi in transito sui filamenti: `#A5F3FC` @ `0.80` intensità
  - Banco particellare (`8000` punti alto / `2000` basso): `#7DD3FC` → `#BAE6FD` (opacità differenziata per profondità)
- **Contatto e sedimento (`fondale`)**:
  - Sorgente calda di contatto: `#FFF3DC` (centro), `#FFD599` (alone)
  - Sedimento illuminato (cerchio `~4 m`): `#4A3B28` (picco creste) → `#2A241C` → `#030810` (nebbia)
  - Punto superficie distante (in alto, `< 2%` larghezza): `#D9F6F4` @ `0.30`

### 1.3 Interfaccia HTML (Shell, Etichette, Pannelli)
- **Testo primario**: `#ECF8FC` (caldo su `fondale`: `#F5EFE6`)
- **Testo secondario / etichette di scena**: `#B8D8E6` (su `notte`: `#DCEFF7`)
- **Testo attenuato / didascalie pannello**: `#6F96A8`
- **Superficie pannello informativo post-clic**: `rgba(4, 15, 28, 0.76)` con `backdrop-filter: blur(18px)`
- **Bordo hairline / pillole (`CV`, chiusura, chip misure)**: `1px solid rgba(165, 243, 252, 0.24)` (`hover`: `rgba(126, 232, 250, 0.55)`)

---

## 2. Tipografia

`Averia Serif Libre` Light (corsivo: nome, sagola, etichette di scena; tondo: titoli di pannelli e pagine) e
`Alegreya Sans` 400/500 (testo e comandi). Servite dal sito, licenze in `storia/CREDITI.md`; corpi nei token.

---

## 3. Materia delle scene

Shader scritti per tappa, senza asset scaricati e senza materiali PBR di three; dettagli a tre scale (sagoma, struttura,
grana), una luce con una direzione. Vietati: contorni al neon uniformi, primitive riconoscibili, simmetria perfetta.

- **Soglia**: superficie vista da sotto, foresta di kelp, banco di pesci; i quattro lumi sono idromeduse.
- **Crepuscolo**: sei organismi, uno per prodotto (tabella delle specie in `REGIA-2.md`), più salpe.
- **Medusa**: una Chrysaora in controluce, campana, organi, veli, tentacoli.
- **Notte**: canyon vulcanico, quattro organismi coloniali (le macchine) legati da stoloni percorsi da impulsi.
- **Fondale**: una tridacna socchiusa con la perla che illumina un giardino.

---

## 4. Movimento

Numeri di camera e ritmi nello storyboard e in `src/scena/*/disposizione.mjs`. Ogni scena risponde al puntatore anche a
scroll fermo, entro mezzo secondo, con molle e senza scatti; al banco (`?banco=1`) tutto è funzione di progresso, tempo e
puntatore.

---

## 5. Criteri osservabili e testo a schermo

I criteri per tappa sono in `storia/storyboard.json`; in scena solo nome, etichette, email e comandi, **nessun numero**.

---

## 6. Sistema dei pannelli e delle pagine dedicate (P-02)

### 6.1 Token semantici aggiunti in `tokens.css`
Tutti i colori e le superfici dei pannelli e delle pagine dedicate vivono in `apps/vetrina/src/styles/tokens.css` (nessun esadecimale in `vetrina.css` o `pannelli.css`):
- **Stati telemetrici e modulo**: `--stato-ok*`, `--stato-avviso*`, `--stato-errore*`, `--stato-ignoto*`.
- **Campi e tavole**: `--superficie-campo`, `--superficie-campo-focus`, `--superficie-diagramma`, `--griglia-batimetrica`.
- **Larghezze pannelli**: `--larghezza-pannello-medio` (`38rem`), `--larghezza-pannello-ampio` (`42rem`).
- **Stampa CV (`@media print`)**: `--stampa-sfondo`, `--stampa-testo`, `--stampa-secondario`, `--stampa-bordo`, `--stampa-accento`.

### 6.2 Guscio condiviso e morfologia distinta per area
Pannelli e pagine sono tavole da naturalista in cianotipia lette sott'acqua (`styles/pannelli.css`). Ogni area ha **sia un pannello sovrapposto alla scena** (`PannelloArea.astro`, guidato da `pannello.mjs`) **sia una pagina dedicata EN/IT** (`PaginaArea.astro`, completa senza WebGL né JS):
1. **Prodotti (`prodotti` / `/{en,it}/open-source/`)**: una tavola per organismo, misure con fonte verificabile.
2. **Insight (`insight` / `/{en,it}/insight/` + `/<slug>/`)**: indice e schede di lettura con `DiagrammaInsight` in SVG.
3. **Infrastruttura (`infrastruttura` / `/{en,it}/infrastruttura/`)**: mappa topologica dei 4 nodi pubblici (`nomi-pubblici.json`) con nuclei caldi (`--notte-caldo-centro`), collegati da filamenti SVG ciano; sotto, console telemetrica `vivo.mjs` su schema chiuso `/api/v1/vivo.json` (stati `caricamento`, `vivo`, `sconosciuto` (vista a sé, nessun numero stimato), `istantanea` (ripiego del build, resa senza JS: `istantanea-build.mjs`, fonte `VIVO_ISTANTANEA` o `ultimo.json` del compositore), `statico`, `errore`), ogni numero con la sua età (`<time data-eta>`, «vecchio» oltre 2 ore), caricata solo on-demand. Prova: `scripts/misura.py apps/vetrina --stati` sulle demo di `packages/vivo/demo`.
4. **CV (`cv` / `/{en,it}/cv/`)**: registro editoriale caldo sul fondale (`--fondale-caldo-alone`, `--testo-primario-fondale`), matrice competenze tabellare `<dl>`, doppia linea cronologica (esperienze e istruzione), foglio `@media print` ad alto contrasto su carta bianca.
5. **Contatti (`contatti` / `/{en,it}/contatti/`)**: stazione di trasmissione sul fondale con canali diretti, informativa sintetica Cloudflare e modulo `POST /invia` (validazione accessibile per campo, esca `sito_web`, Turnstile lazy solo se `PUBLIC_TURNSTILE_SITEKEY` presente, modalità demo esplicita).

### 6.3 Regole di movimento e prestazioni (P-02)
- Tutte le animazioni CSS nei pannelli, diagrammi SVG e telemetria agiscono **solo su `transform` e `opacity`**.
- `DiagrammaInsight` è 100% leggibile senza JS; quando `diagrammi.mjs` è attivo, usa `IntersectionObserver` per mettere in pausa (`animation-play-state: paused`) i diagrammi fuori viewport (`data-visibile="false"`).
- Ogni animazione e transizione è spenta in `@media (prefers-reduced-motion: reduce)`.
- `diagrammi.mjs`, `vivo.mjs` e `contatti.mjs` si caricano in modo lazy solo quando l'area è aperta o visibile, mantenendo il JS iniziale della shell ben sotto il limite.
