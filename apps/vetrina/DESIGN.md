# DESIGN.md — Sotto la superficie (`apps/vetrina`)

Direzione artistica del racconto 3D a scroll «Sotto la superficie» (tema marino).
Obiettivo percettivo: ingresso calmo e luminoso da «hall» appena sotto il pelo dell'acqua,
progressione continua verso il buio abissale tramite un solo verbo (**scendere**),
e chiusura calda sul fondale. Testo a schermo ridotto al minimo; contenuti completi solo nei pannelli post-clic.

---

## 1. Palette e gestione del gradiente di profondità

### 1.1 Acqua, nebbia e fondale (sfondi e `scene.fog` / `scene.background`)
| Tappa | Range scroll | Fondo alto (`y+`) | Fondo basso / abisso | Nebbia (`FogExp2` / lineare) | Intensità luce ambiente / direzionale |
|---|---|---|---|---|---|
| `soglia` | `0.00 – 0.12` | `#155E75` (verde-ciano superficie) | `#062030` | `#0C3D52` | Direzionale zenitale `(0.15, -1, 0.1)` `#FFF8E7` @ `1.0` (riferimento) |
| `crepuscolo` | `0.12 – 0.38` | `#072033` (blu crepuscolare) | `#030D18` | `#051322` | Dall'alto `#7DD3FC` → `#1E3A5F`, intensità `0.60 → 0.15` (raggi spenti dopo `0.30`) |
| `medusa` | `0.38 – 0.62` | `#020813` (indaco quasi nero) | `#01040A` | `#020710` | Ambiente `#0B172A` @ `0.05`; emissive medusa `0.80` (riposo) / `1.00` (picco) |
| `notte` | `0.62 – 0.85` | `#02050B` (vuoto blu-nero) | `#040C17` | `#02060E` | Ambiente `#060D1A` @ `0.03`; 4 point light calde @ `0.60` (raggio `1.5 m`) |
| `fondale` | `0.85 – 1.00` | `#02060D` | `#030810` | `#030810` (chiusura a `25 m`) | Point light calda in `(0, -64.8, -8)` @ `0.70`; punto superficie alto @ `0.30` |

> **Regola tecnica anti-banding (obbligatoria)**: sui blu scuri (`< #0A1E30`) il gradiente a 8 bit produce bande visibili. Applicare **dithering triangolare blu-noise o hash per pixel** (`±0.5 / 255.0` prima dell'output sRGB) nello shader di sfondo / post-processing su tutte le tappe. Nessuna tappa attraversa mai un `#000000` piatto uniforme.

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

| Ruolo | Famiglia font | Peso | Dimensione (desktop `1440×900` / fluid `clamp`) | Tracking | Note d'uso |
|---|---|---|---|---|---|
| Nome in shell (`cv.nome`) | `Cormorant Garamond` | `400`–`500` | `clamp(1.35rem, 1.8vw, 1.75rem)` (`~24–28px`) | `+0.01em` | Solo in alto a sinistra nella shell; stile editoriale calmo |
| Comandi shell (`Vista rapida`, `CV`, `Risalita`) | `Plus Jakarta Sans` (fallback `Inter`) | `500` | `0.8125rem` (`13px`) | `+0.02em` | Massima leggibilità su acqua chiara e scura |
| Etichette di scena (lumi, prodotto, nodi, email) | `Plus Jakarta Sans` | `400`–`500` | `0.875rem` (`14px`) | `+0.015em` | Nessun testo superfluo; ombra morbida `0 1px 10px rgba(2, 8, 19, 0.75)` |
| Titoli e testi pannello post-clic | `Cormorant Garamond` (titolo `1.75rem`) + `Plus Jakarta Sans` (corpo `0.9375rem`, `line-height: 1.6`) | `400` | — | `0` | Visibili esclusivamente dopo il clic |
| Metadati tecnici / unità (`tabular-nums`) | `JetBrains Mono` | `400` | `0.75rem` (`12px`) | `+0.08em` | Solo dentro pannelli o tacche profondità (mai in scena nella tappa `notte`) |

---

## 3. Materiali e Shader della famiglia bioluminescente

Tutte le forme delle tappe `crepuscolo` (6 varianti parametriche di una stessa famiglia shader, non 6 modelli scolpiti) e la `medusa` condividono un'unica grammatica materica **non PBR opaca**, basata su trasparenza additiva/traslucida a controllo di vista:

1. **Fresnel Rim Dominance**:
   - L'emissione è proporzionale a `pow(1.0 - abs(dot(N, V)), p)` (`p ≈ 2.2–2.8`), così il contorno e le pieghe brillano mentre il centro resta semitrasparente.
   - Nessuna luce direzionale sulle 6 forme di `crepuscolo`: le forme sono sorgenti auto-emissive (`emissive` rim `#22D3EE` + core interno `#8B5CF6`).
2. **Spessore a doppio strato (`medusa` e forme a membrana)**:
   - Rendering a due passaggi o doppio guscio (esoglea esterna + endoglea/canali radiali interni con fase cromatica ciano → viola) per dare profondità reale anche in primo piano senza `MeshPhysicalMaterial` trasmissivo pesante su mobile.
3. **Variazione parametrica delle 6 forme (`crepuscolo`)**:
   - Un'unica geometria toroidale/nastriforme parametrica deformata via vertex shader (`uTwist`, `uRippleFreq`, `uFoldPhase`, `uColorMix`): cambia la **torsione** con lo scroll, mai la scala uniforme.
4. **Onda di luce sui filamenti (`medusa`)**:
   - Ogni filamento riceve una coordinata normalizzata `vAlong` (`0.0` campana → `1.0` punta).
   - Un fronte d'onda `exp(-pow((vAlong - uWavePos) / 0.14, 2.0))` inietta un picco emissivo `#7EE8FA` → `#A78BFA` che attraversa il filamento in `0.8 s` dopo ogni contrazione, lasciando il resto del filamento più tenue.
5. **Particelle e raggi**:
   - **Neve marina**: punti soft-circle (`<= 3 px` a `1080p`), intensità decrescente con la profondità (`100%` in `soglia`, `50%` in `crepuscolo`, rada in `medusa`, quasi assente in `fondale`).
   - **Raggi (`soglia`)**: piani incrociati con blending additivo (`AdditiveBlending`, `depthWrite: false`), mascherati da rumore verticale 2D morbido.

---

## 4. Regole di movimento: durate, easing e ritmi

| Elemento | Durata / Periodo | Easing / Legge fisica | Comportamento a scroll fermo |
|---|---|---|---|
| **Onde superficie (`soglia`)** | Periodo `6–8 s` | Sinusoidale multi-ottava morbida, nessuna onda frangente | Continua lenta e ipnotica |
| **Raggi solari (`soglia`)** | Deriva `<= 0.5 m / 10 s`; respiro `8 s` | `sin(t)` `±10%` intensità | Respiro continuo |
| **Neve marina** | Salita `<= 0.1 m/s` (in `medusa` accelera durante la spinta) | Deriva lineare + lieve turbolenza curl | Lenta risalita passiva |
| **Quattro lumi (`soglia`)** | Respiro `4 s` sfasato per lume | `sin(t + phase)` `±15%` luminosità; fermi nello spazio | Solo pulsazione luminosa |
| **Discesa al clic sul lume (`soglia`)** | `1.2 s` | `power2.inOut` lungo il binario camera fino alla profondità target | Camera ferma a fine transizione |
| **Camera a scroll fermo (`soglia`)** | Ciclo `8 s` | Oscillazione verticale/laterale `±2 cm` | Nessun altro moto idle |
| **Forme `crepuscolo`** | Rotazione `20 s / giro` (solo forma in primo piano) | Torsione guidata direttamente dallo scroll (`~4%` scroll per forma); le altre 5 ferme | Rotazione lenta continua solo sul soggetto attivo |
| **Contrazione campana (`medusa`)** | Chiusura `0.35 s` (`-25%` diametro), riapertura `0.9 s` | Impulsi legati allo scroll (max `1.6` contrazioni/s); distensione completa in `1.5 s` | La campana si distende e resta sospesa |
| **Filamenti + onda di luce (`medusa`)** | Propagazione onda `0.8 s` | Catena inerziale con ritardo crescente dalla campana alle punte; mai paralleli | Ricadono morbidamente aprendosi a ventaglio |
| **Inseguimento camera (`medusa`)** | Ritardo `0.3 s` | Spring smorzato dietro la campana a `4 m`, nessuna orbita attorno al soggetto | Si assesta senza oscillazioni residue |
| **Nodi e banco (`notte`)** | Gusci `30 s / giro`; impulsi ogni `1.5 s` (durata `2.0 s`); banco `0.5 m/s` | Ordine deterministico da seme fisso; flusso GPU curl-noise compatto fra due nodi | Ciclo continuo autonomo e silenzioso |
| **Luce contatto (`fondale`)** | Pulsazione `5 s` (`±8%`) | Sinusoidale calda; sedimento fermo | Quasi immobile, attesa contemplativa |
| **Risalita rapida (`fondale` → `soglia`)** | `2.5 s` | `power3.inOut` sul binario all'indietro | Ripristina stato di quiete iniziale |

---

## 5. Checklist criteri osservabili e budget testo

- **Soglia**: terzo superiore più luminoso, zero solidi/creature, 4 lumi visibili a 4 quote diverse (`Prodotti`, `Insight`, `Infrastruttura`, `CV`), solo nome + shell.
- **Crepuscolo**: 1 forma in primo piano (`40–75%` altezza, lato sx o dx), eventuali altre `< 1/4` e più scure, 1 sola etichetta (`nome` prodotto, max 2 parole), zero raggi dall'alto dopo `0.3`.
- **Medusa**: unico soggetto (campana `>= 35%`, totale `>= 70%` altezza), zero testo di scena (titolo solo dopo `0.85`), filamenti con curvature diverse che si incrociano, spessore campana a due strati + onda di luce localizzata lungo i filamenti.
- **Notte**: 4 nodi con etichette da max 4 parole (`nomi-pubblici.json#macchine`), almeno un impulso visibile lontano dai nodi, 1 solo banco compatto senza sagome di animali, **nessun numero in scena**.
- **Fondale**: 1 sorgente calda centrata sul sedimento, 1 solo puntino chiaro in alto (`< 2%` larghezza), acqua intermedia scura senza neve fitta, in scena solo email + comandi `CV` e `Risalita`.

---

## 6. Sistema dei pannelli e delle pagine dedicate (P-02)

### 6.1 Token semantici aggiunti in `tokens.css`
Tutti i colori e le superfici dei pannelli e delle pagine dedicate vivono in `apps/vetrina/src/styles/tokens.css` (nessun esadecimale in `vetrina.css` o `pannelli.css`):
- **Stati telemetrici e modulo**: `--stato-ok*`, `--stato-avviso*`, `--stato-errore*`, `--stato-ignoto*`.
- **Campi e tavole**: `--superficie-campo`, `--superficie-campo-focus`, `--superficie-diagramma`, `--griglia-batimetrica`.
- **Larghezze pannelli**: `--larghezza-pannello-medio` (`38rem`), `--larghezza-pannello-ampio` (`42rem`).
- **Stampa CV (`@media print`)**: `--stampa-sfondo`, `--stampa-testo`, `--stampa-secondario`, `--stampa-bordo`, `--stampa-accento`.

### 6.2 Guscio condiviso e morfologia distinta per area
Ogni area ha **sia un pannello vitreo sovrapposto alla scena** (`PannelloArea.astro`, guidato da `pannello.mjs`) **sia una pagina dedicata EN/IT** (`PaginaArea.astro`, completa senza WebGL né JS):
1. **Prodotti (`prodotti` / `/{en,it}/open-source/`)**: schede modulari con accento ciano (`--bio-ciano-nucleo`), indice numerato mono, badge repo e blocchi misura con fonte verificabile.
2. **Insight (`insight` / `/{en,it}/insight/` + `/<slug>/`)**: spina dorsale verticale bioluminescente viola-ciano (`--bio-viola-chiaro` → `--bio-ciano-nucleo`), nessun muro di card ripetute; ogni voce porta a una scheda di lettura ampia con tavola SVG `DiagrammaInsight`.
3. **Infrastruttura (`infrastruttura` / `/{en,it}/infrastruttura/`)**: mappa topologica dei 4 nodi pubblici (`nomi-pubblici.json`) con nuclei caldi (`--notte-caldo-centro`), collegati da filamenti SVG ciano; sotto, console telemetrica `vivo.mjs` su schema chiuso `/api/v1/vivo.json` (stati `caricamento`, `vivo`, `sconosciuto` (vista a sé, nessun numero stimato), `istantanea` (ripiego del build, resa senza JS: `istantanea-build.mjs`, fonte `VIVO_ISTANTANEA` o `ultimo.json` del compositore), `statico`, `errore`), ogni numero con la sua età (`<time data-eta>`, «vecchio» oltre 2 ore), caricata solo on-demand. Prova: `scripts/misura.py apps/vetrina --stati` sulle demo di `packages/vivo/demo`.
4. **CV (`cv` / `/{en,it}/cv/`)**: registro editoriale caldo sul fondale (`--fondale-caldo-alone`, `--testo-primario-fondale`), matrice competenze tabellare `<dl>`, doppia linea cronologica (esperienze e istruzione), foglio `@media print` ad alto contrasto su carta bianca.
5. **Contatti (`contatti` / `/{en,it}/contatti/`)**: stazione di trasmissione sul fondale con canali diretti, informativa sintetica Cloudflare e modulo `POST /invia` (validazione accessibile per campo, esca `sito_web`, Turnstile lazy solo se `PUBLIC_TURNSTILE_SITEKEY` presente, modalità demo esplicita).

### 6.3 Regole di movimento e prestazioni (P-02)
- Tutte le animazioni CSS nei pannelli, diagrammi SVG e telemetria agiscono **solo su `transform` e `opacity`**.
- `DiagrammaInsight` è 100% leggibile senza JS; quando `diagrammi.mjs` è attivo, usa `IntersectionObserver` per mettere in pausa (`animation-play-state: paused`) i diagrammi fuori viewport (`data-visibile="false"`).
- Ogni animazione e transizione è spenta in `@media (prefers-reduced-motion: reduce)`.
- `diagrammi.mjs`, `vivo.mjs` e `contatti.mjs` si caricano in modo lazy solo quando l'area è aperta o visibile, mantenendo il JS iniziale della shell ben sotto il limite.
