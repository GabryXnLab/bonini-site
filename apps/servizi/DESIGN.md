# DESIGN.md — «Bottega & Officina» (`apps/servizi`)

Linguaggio visivo di `servizi.metisnet.dev`, dedicato alle attività locali della Val di Sieve (cantine, officine, trattorie, botteghe artigiane, studi) e ai lavori a distanza. È un'identità distinta da `apps/vetrina`: luminosa, tattile, editoriale e operativa, senza alcuna scena 3D né WebGL.

---

## 1. Palette e colori semantici

I token completi vivono in `src/styles/tokens.css` e sono applicati via CSS custom properties con supporto nativo per modalità chiara (predefinita) e scura (`[data-tema="scuro"]`). Ogni coppia testo/sfondo rispetta **WCAG AA ≥ 4.5:1** e ogni bordo interattivo supera **3:1**.

### Tema chiaro (calce, terracotta e cipresso)
| Ruolo | Token | Valore | Uso |
|---|---|---|---|
| Sfondo pagina | `--sfondo` | `#FAF7F2` | Carta calda, mai bianco clinico |
| Superficie fascia | `--superficie` | `#F1EBE1` | Bande di separazione, schede secondarie |
| Superficie elevata | `--superficie-alta` | `#FFFFFF` | Moduli, simulatori interattivi, visore |
| Superficie scura d'ancoraggio | `--superficie-scura` | `#1B2420` | Patto di trasparenza AI, elementi ad alto rilievo |
| Testo primario | `--testo` | `#1A1E1B` | Inchiostro caldo (~15.6:1 su `--sfondo`) |
| Testo attenuato | `--testo-tenue` | `#4C544E` | Didascalie, metadati, sottotitoli (~7.1:1) |
| Testo su fascia scura | `--testo-su-scuro` | `#F5F2EB` | Titoli e corpo su `--superficie-scura` |
| Testo tenue su scuro | `--testo-tenue-su-scuro` | `#BDC7C0` | Note su `--superficie-scura` |
| Accento primario | `--accento` | `#B24322` | Terracotta Impruneta: CTA principali, indicatori |
| Accento hover | `--accento-hover` | `#8F3318` | Stato hover/active CTA primarie |
| Testo su accento | `--accento-testo` | `#FFFFFF` | Contrasto 5.65:1 su `--accento` |
| Tinta accento | `--accento-tinta` | `#F7E6DE` | Evidenziazioni soft, badge tema scelto |
| Accento secondario | `--secondario` | `#1E5641` | Verde cipresso: badge positivi, link operativi |
| Tinta secondario | `--secondario-tinta` | `#E3EFE9` | Sfondo badge conferma |
| Bordo strutturale | `--bordo` | `#DDD4C6` | Filetti, griglie, separatori |
| Bordo interattivo | `--bordo-forte` | `#7D7364` | Bordi campi input e controlli (~4.3:1) |
| Focus | `--focus` | `#1E5641` | Anello `2px solid` con `outline-offset: 2px` |

### Tema scuro (`[data-tema="scuro"]`, officina serale calda)
- `--sfondo: #151412`, `--superficie: #1F1D1A`, `--superficie-alta: #282521`, `--superficie-scura: #101412`
- `--testo: #F4EFE6`, `--testo-tenue: #BDB4A6`
- `--accento: #E87A56`, `--accento-hover: #F29172`, `--accento-testo: #151412`, `--accento-tinta: #36211A`
- `--secondario: #6DC99E`, `--secondario-tinta: #182C23`
- `--bordo: #35312B`, `--bordo-forte: #8A8174`, `--focus: #F4B860`

### Colori semantici di stato
- Conferma (`ok`): `--stato-ok` (`#185C3A` chiaro / `#6DC99E` scuro), `--stato-ok-sfondo` (`#E2F3EA` / `#162C22`)
- Avviso (`avviso`): `--stato-avviso` (`#8C4B08` / `#F4B860`), `--stato-avviso-sfondo` (`#FDF1DF` / `#2E2314`)
- Errore (`errore`): `--stato-errore` (`#A32121` / `#F48C8C`), `--stato-errore-sfondo` (`#FBE7E7` / `#321A1A`)

---

## 2. Tipografia (zero font remoti, zero richieste esterne)

- **Display / Titoli** (`--font-display`): `"Iowan Old Style", "Palatino Linotype", "Book Antiqua", Georgia, "Liberation Serif", serif` — calore editoriale da cartello di bottega e menu.
- **Corpo / Interfaccia** (`--font-sans`): `ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif` — leggibilità immediata a qualsiasi densità.
- **Tecnico / Codici / Numeri** (`--font-mono`): `ui-monospace, "SFMono-Regular", Menlo, Monaco, Consolas, "Liberation Mono", monospace` con `font-variant-numeric: tabular-nums` — codici ricambi, soglie, orari, etichette numerate.

Scala fluida (`clamp`):
- Hero `h1`: `clamp(2.15rem, 4.4vw, 3.45rem)`, interlinea `1.08`, tracking `-0.02em`
- Titolo sezione `h2`: `clamp(1.65rem, 3vw, 2.35rem)`, interlinea `1.14`, tracking `-0.015em`
- Titolo voce `h3`: `clamp(1.15rem, 1.5vw, 1.35rem)`, interlinea `1.25`
- Corpo: `1rem` (`16px`), interlinea `1.6`, misura max `62ch`
- Etichette e note: `0.875rem` (`14px`) / `0.8125rem` (`13px`) — mai sotto `12px`

---

## 3. Ritmo, griglie e forme

- **Mobile-first**: base `1rem` (`16px`), padding orizzontale `--gutter: clamp(1rem, 3.5vw, 2.25rem)`, contenitore massimo `--larghezza-max: 74rem` (`1184px`).
- **Ritmo verticale**: `--spazio-sezione: clamp(3.25rem, 6.5vw, 5.75rem)` con alternanza di fondi (`--sfondo` → `--superficie` → `--sfondo` → `--superficie-scura`) per dare respiro senza aggiungere box ridondanti.
- **Raggi**: contenitori tecnici `--raggio-sm: 6px`, schede e simulatori `--raggio-md: 12px`, pulsanti e chip `--raggio-pillola: 999px` (azioni) / `--raggio-sm` (controlli segmentati).
- **Target touch**: ogni controllo interattivo (`button`, `a.pulsante`, link nav, chip, input) ha dimensione minima `44px × 44px` (`--target-min: 44px`).

### Principio di varietà strutturale (nessuna card ripetuta ovunque)
Ogni sezione usa una struttura visiva propria, pensata per i suoi dati:
1. **Hero (`HeroServizi`)**: split asimmetrico con promessa editoriale a sinistra e **Banco di prova** a tre schede interattive a destra (barre di confronto, stato giacenza `FIL-04E`, scheda chiamata AI).
2. **Come lavoro (`PattoLavoro`)**: registro numerato orizzontale (`01`–`05`) a filetti verticali su fascia `--superficie`, senza cornici chiuse.
3. **01 · Siti web (`SezioneSiti`)**: indice tipografico aperto a 3 righe con filetti orizzontali + ponte asimmetrico verso `/it/temi/` con 4 miniature cromatiche CSS dal vivo.
4. **02 · Gestionali (`SezioneGestionali`)**: elenco puntato numerato a sinistra e **workbench interattivo di magazzino** a destra (3 settori, KPI, sparkline SVG, tabella responsive, simulazione riordino).
5. **03 · Assistenti AI (`SezioneAssistenti`)**: due canali con forme opposte (simulatore chat a 2 stati a sinistra, timeline verticale di telefonata a destra) ancorati dalla banda scura del Patto di trasparenza.
6. **04 · Fondamenta (`SezioneBase`)**: tre colonne tipografiche leggere + striscia orizzontale di rimando a «A distanza».
7. **Contatti (`SezioneContatti`)**: blocco asimmetrico con promessa di risposta + chip di precompilazione + form `/invia` con sigillo antispam Turnstile caricato on-demand.
8. **Visore temi (`/it/temi/`, `/en/themes/`)**: banco di campionatura con filtri per categoria, 8 anteprime dal vivo (ciascuna con il proprio archetipo e palette da `temi.json`), selettore chiaro/scuro e computer/telefono, modalità schermo intero `<dialog>` e scorciatoie tastiera.

---

## 4. Movimento e regole di performance

- **Solo proprietà composite**: animazioni e transizioni agiscono esclusivamente su `transform` e `opacity` (plus `background-color`/`border-color` su interazioni utente). Vietato animare `width`, `height`, `top`, `left`, `margin` o proprietà layout.
- **Zero loop infiniti**: le comparse allo scroll (`.rivela`) usano un unico `IntersectionObserver` con `unobserve` immediato dopo l'ingresso in viewport.
- **Rispetto assoluto di `prefers-reduced-motion: reduce`**: ogni transizione, animazione CSS e animazione Web Animations API (`Element.animate`) si azzera o passa a stato istantaneo quando l'utente preferisce movimento ridotto.
- **Zero richieste esterne al caricamento**: nessuna Google Font, nessuna immagine esterna, Turnstile caricato solo al primo `focusin` dentro un modulo di contatto.

---

## 5. Architettura riusabile (per correzioni e manutenzione)

- **Token CSS**: `src/styles/tokens.css`
- **Reset, focus e classi utility**: `src/styles/base.css`
- **Testata, footer e drawer mobile**: `src/styles/layout.css`, `src/components/Testata.astro`, `src/components/Piede.astro`, `src/layouts/Base.astro`
- **Dati e rotte**: `src/lib/dati.mjs`, `src/seo.mjs`
- **Modulo di contatto**: `src/lib/modulo.mjs`, `src/styles/contatti.css`, `src/components/ModuloContatto.astro`, `src/components/SezioneContatti.astro`
- **Home**: `src/styles/home.css`, `src/lib/home.mjs`, `src/components/PaginaHome.astro`
- **Visore temi**: `src/lib/visore-temi.mjs`, `src/styles/temi.css`, `src/components/VisoreTemi.astro`
