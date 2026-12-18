# DESIGN.md — Engineering Log (`apps/blog`)

Linguaggio visivo del blog tecnico personale su `https://blog.bonini.metisnet.dev`.
Parente diretto di `apps/vetrina` («Sotto la superficie», `apps/vetrina/DESIGN.md` e `apps/vetrina/src/styles/tokens.css`),
senza alcuna scena 3D e senza JavaScript obbligatorio: costruito intorno al conforto della lettura lunga di articoli
tecnici in inglese (codice, tabelle di misure, fonti), su telefono e su desktop.

---

## 1. Palette e colori semantici (`src/styles/tokens.css`)

Nessun colore esadecimale vive fuori da `src/styles/tokens.css`. Il blog abita la fascia calma fra crepuscolo e abisso:
mai un nero piatto `#000000`, mai un ciano abbagliante sotto il testo lungo.

### 1.1 Superfici e bacino di lettura
- **Fondo abisso (`--sfondo-abisso`)**: `#04101C` — piano principale su cui scorre la prosa.
- **Alone di superficie (`--sfondo-soglia-alone`)**: `rgba(21, 94, 117, 0.24)` — velatura radiale leggerissima in cima alla pagina, eco della soglia di `vetrina` senza ridurre il contrasto.
- **Superficie codice (`--superficie-codice`)**: `#020A14` — vasca più scura per blocchi di codice Shiki (`github-dark-high-contrast`), bordo `--bordo-hairline-tenue`.
- **Superficie elevata (`--superficie-elevata`)**: `rgba(7, 25, 42, 0.62)` — callout, indice mobile, tavole di sottoscrizione feed.
- **Superficie tabella testa / zebra**: `--superficie-tabella-testa` (`rgba(126, 232, 250, 0.06)`), `--superficie-tabella-riga` (`rgba(165, 243, 252, 0.025)`).
- **Registro caldo di chiusura (`--superficie-calda`)**: `rgba(38, 28, 17, 0.42)` con hairline `--bordo-caldo` (`rgba(255, 213, 153, 0.30)`) — usato nel colophon di piede e nella fascia di discussione esterna, eco della tappa `fondale`.

### 1.2 Inchiostri (contrasto verificato ≥ WCAG AA, corpo AAA)
- **Titoli e testo primario (`--testo-primario`)**: `#ECF8FC` (~16.1:1 su `#04101C`).
- **Prosa lunga (`--testo-prosa`)**: `#D4E7F0` (~13.2:1 su `#04101C`) — leggermente ammorbidito per ridurre l'alone su schermi OLED durante letture di 10–20 minuti.
- **Testo secondario (`--testo-secondario`)**: `#B8D8E6` (~11.3:1).
- **Metadati, date, didascalie (`--testo-attenuato`)**: `#8CB1C3` (~7.6:1, ben oltre AA 4.5:1).
- **Testo su registro caldo (`--testo-caldo`)**: `#F5EFE6` (titoli/testi in chiusura).

### 1.3 Accenti bioluminescenti e stati
- **Link e segnale attivo (`--bio-ciano-nucleo` / `--bio-ciano-alone`)**: `#7EE8FA` / `#22D3EE`.
- **Filo editoriale, tag, traccia indice (`--bio-viola-chiaro`)**: `#A78BFA`.
- **Accento caldo fondale (`--fondale-caldo-alone`)**: `#FFD599`.
- **Badge bozza dev (`--stato-bozza`)**: `#FBBF24` su `rgba(251, 191, 36, 0.14)`, bordo `rgba(251, 191, 36, 0.46)` — visibile solo in `astro dev`, mai nella build.
- **Focus tastiera (`--focus-anello` / `--focus-alone`)**: `#7EE8FA` (2px solid, offset 3px) + halo `rgba(126, 232, 250, 0.28)`.

---

## 2. Tipografia (font locali, zero CDN)

Caricati da `src/styles/fonts.css` con i soli 4 subset `latin` `.woff2` (`font-display: swap`, totale ~68 KB):
- **Display e titoli editoriali (`--font-serif`)**: `Cormorant Garamond` (500), fallback serif classici. Titolo articolo `clamp(2.15rem, 4.8vw, 3.35rem)`, `line-height: 1.08`, tracking `-0.015em`.
- **Prosa e comandi (`--font-sans`)**: `Plus Jakarta Sans` (400, 600), fallback di sistema. Prosa `clamp(1rem, 0.96rem + 0.22vw, 1.0625rem)`, `line-height: 1.75`, misura colonna `66ch`.
- **Codice, date, tabelle numeriche, metadati (`--font-mono`)**: `JetBrains Mono` (400), `font-variant-numeric: tabular-nums` su date, tempi di lettura e celle di misura.

---

## 3. Ritmo, forme e grammatica distinta per schermata

Principio guida: **nessuna griglia di card identiche ripetute ovunque; ogni schermata ha la propria morfologia.**

1. **Testata (`Testata.astro`) e Piede (`Piede.astro`)**: barra superiore pulita a riga singola (lume pulsante + marchio serif + `/ log` a sinistra; `Feeds` e `bonini.metisnet.dev ↗` a destra, tutti con target touch ≥ `44px`); piede in registro caldo con colophon breve e collegamenti diretti ai feed e al sito personale.
2. **Indice / Home (`/`)**:
   - Testata asimmetrica (*Engineering Log*) con striscia feed/stato a destra su desktop.
   - Con articoli: il più recente ha apertura larga a piena colonna editoriale (`dispaccio-principale`) con hairline ciano-viola superiore; i precedenti scorrono su una **spina cronologica verticale** (`spina-archivio`) con colonna anno/data in mono a sinistra e titoli aperti senza cornici pesanti.
   - Stato vuoto (0 articoli pubblicati nella build): camera di attesa editoriale (`camera-attesa`) con linea batimetrica SVG statica, spiegazione chiara dei temi e due azioni dirette (iscriversi ai feed o visitare il sito personale).
3. **Articolo (`/posts/<slug>/`)**:
   - Barra di avanzamento lettura in puro CSS (`animation-timeline: scroll()` quando supportata, solo `transform: scaleX()`).
   - Testata aperta + registro metadati tabellare orizzontale (data, eventuale aggiornamento, tempo di lettura, tag).
   - Desktop (`>= 1120px`): colonna di lettura `66ch` + indice laterale sticky (`On this page`) solo se ci sono ≥ 2 intestazioni. Mobile: `<details>` nativo richiudibile, zero JS.
   - Prosa tecnica dedicata (`src/styles/prosa.css`): blocchi di codice Shiki con scorrimento orizzontale sicuro su 390px, tabelle di misure scorrevoli con numeri tabellari, figure con didascalia, citazioni con barra bioluminescente.
   - Fascia discussione in registro caldo (`fascia-discussione`) resa **solo se `discussione` è presente nel frontmatter**.
4. **Syndication Desk (`/feeds/`)**: scheda tecnica a due corsie per RSS 2.0 (`/rss.xml`) e JSON Feed 1.1 (`/feed.json`) con URL canonici pronti alla copia, nota sul contenuto e collegamenti diretti.
5. **Archivio argomento (`/tags/<tag>/`)**: registro dedicato per tag con barra orizzontale di cambio argomento; generato solo per i tag presenti sugli articoli visibili.
6. **Errore 404 (`/404.html`)**: schermo dedicato *Uncharted depth* con navigazione immediata verso indice, feed e sito personale.

---

## 4. Movimento e prestazioni

- **Zero JavaScript client-side**: tutta l'interazione (indice mobile `<details>`, navigazione, ancore, feed) è HTML e CSS nativi.
- **Animazioni solo su `transform` e `opacity`**:
  - Pulsazione calma del lume nel marchio (`lume-respiro`, 4.5s, `opacity` + `transform: scale`).
  - Barra di avanzamento lettura su articolo (`scaleX` legata a `scroll()` via `@supports (animation-timeline: scroll())`).
  - Transizioni brevi (`180ms`) su colore/bordo al passaggio del cursore.
- **`@media (prefers-reduced-motion: reduce)`**: spegne tutte le animazioni, la barra di scorrimento animata e lo `scroll-behavior: smooth`.
- **Budget pagina articolo**: CSS inline, 0 KB JS, 4 font locali (~68 KB) + HTML (~12–18 KB) = sotto i 100 KB trasferiti senza immagini.
- **Stampa (`@media print`)**: foglio leggibile su carta bianca ad alto contrasto, senza barra di navigazione né indici laterali.

---

## 5. File riutilizzabili per interventi futuri

| File | Ruolo |
|---|---|
| `src/styles/tokens.css` | Unica fonte di colori, tipografia, spazi, raggi, z-index e durate |
| `src/styles/fonts.css` | Dichiarazioni `@font-face` locali (subset latin `.woff2`) |
| `src/styles/base.css` | Reset, sfondo bacino, testata, piede, pillole, focus, reduced-motion, print |
| `src/styles/schermate.css` | Layout specifici per Home, stato vuoto, Feeds, Tag e 404 |
| `src/styles/prosa.css` | Layout articolo, metadati, indice, prosa tecnica, codice, tabelle, discussione |
| `src/layouts/Base.astro` | Guscio HTML, `<head>`, canonical, Open Graph, `<link rel="alternate">` feed, JSON-LD |
| `src/components/Testata.astro` | Barra superiore condivisa |
| `src/components/Piede.astro` | Colophon caldo di chiusura |
| `src/components/TagElenco.astro` | Pillole tag accessibili (`>= 44px` su link) |
| `src/lib/posts.mjs` | Filtro bozze, ordinamento, slug, canonical, tempo di lettura, formattazione date |
| `src/lib/feeds.mjs` | Generatori puri RSS 2.0 e JSON Feed 1.1 |
| `src/lib/og.mjs` | Generatore SVG + rendering PNG 1200×630 via `sharp` |
