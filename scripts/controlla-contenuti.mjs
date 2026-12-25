#!/usr/bin/env node
// Controlla contenuti/*.json: schemi chiusi, dati personali e nomi veri assenti, fonti che rispondono 200 col valore.
// Uso: node scripts/controlla-contenuti.mjs [--offline] [--pdf]   (--offline salta la rete; --pdf controlla i PDF del CV e non fa altro)
import { readFileSync, readdirSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';

const radice = join(dirname(fileURLToPath(import.meta.url)), '..');
const offline = process.argv.includes('--offline');

// --pdf: i PDF pubblici del CV sono quelli che Typst ricava ora da contenuti/cv.*.json (stessi byte) e il modello
// non nomina telefono né consenso: i dati personali vietati restano esclusi dai JSON dal controllo sugli schemi chiusi.
if (process.argv.includes('--pdf')) {
  const mal = [];
  const modello = readFileSync(join(radice, 'contenuti/cv.typ'), 'utf8');
  if (/telefon|phone|consens|gdpr|679/i.test(modello)) mal.push('contenuti/cv.typ: nomina telefono o consenso');
  const tmp = mkdtempSync(join(tmpdir(), 'cv-pdf-'));
  try {
    for (const l of ['en', 'it']) {
      const json = readFileSync(join(radice, `contenuti/cv.${l}.json`), 'utf8');
      if (/consens[oi]|gdpr|trattamento dei dati|679\/2016|autorizzo/i.test(json)) mal.push(`cv.${l}.json: riga di consenso GDPR`);
      const rel = `apps/vetrina/public/cv/gabriele-bonini-cv.${l}.pdf`;
      if (!existsSync(join(radice, rel))) { mal.push(`${rel} manca (scripts/genera-cv.sh)`); continue; }
      const fresco = join(tmp, `${l}.pdf`);
      execFileSync('typst', ['compile', '--input', `dati=cv.${l}.json`, '--root', radice, join(radice, 'contenuti/cv.typ'), fresco], { env: { ...process.env, SOURCE_DATE_EPOCH: '0' } });
      if (!readFileSync(fresco).equals(readFileSync(join(radice, rel)))) mal.push(`${rel} non corrisponde ai dati (scripts/genera-cv.sh)`);
    }
  } finally { rmSync(tmp, { recursive: true, force: true }); }
  if (mal.length) { console.error(mal.map((e) => `ROSSO ${e}`).join('\n')); process.exit(1); }
  console.log('pdf ok: cv en e it corrispondono ai dati, senza telefono né consenso');
  process.exit(0);
}
const leggi = (p) => readFileSync(join(radice, p), 'utf8');
const errori = [];
const rosso = (msg) => errori.push(msg);

const file = {
  'contenuti/cv.en.json': 'cv.schema.json',
  'contenuti/cv.it.json': 'cv.schema.json',
  'contenuti/prodotti.json': 'prodotti.schema.json',
  'contenuti/nomi-pubblici.json': 'nomi-pubblici.schema.json',
  'contenuti/registro.json': 'registro.schema.json',
};

// 1. Schemi chiusi
const ajv = new Ajv2020({ allErrors: true, strict: true });
const dati = {};
for (const [percorso, schema] of Object.entries(file)) {
  const validate = ajv.getSchema(schema) ?? ajv.compile(JSON.parse(leggi(`contenuti/schemi/${schema}`)));
  dati[percorso] = JSON.parse(leggi(percorso));
  if (!validate(dati[percorso])) {
    for (const e of validate.errors) rosso(`${percorso}: schema ${e.instancePath || '/'} ${e.message}`);
  }
}

// 2. Dati che non devono comparire (i controlli si fanno sul testo di ogni file)
const vietati = [
  ['telefono', /(?:\+|00)\s?39[\s.\d]{8,}|\b3\d{2}[\s.-]?\d{3}[\s.-]?\d{3,4}\b|\b0\d{1,3}[\s/.-]\d{5,8}\b/],
  ['indirizzo', /\b(?:Via|Viale|Piazza|Corso|Strada|Largo|Vicolo|Loc\.|Località)\s+[A-Z][\w' ]{2,40},?\s*(?:n\.?\s*)?\d+/],
  ['CAP', /\b5[0-9]{4}\s+(?:Pontassieve|Firenze|Florence|Rufina|Londa|Dicomano)\b/],
  ['data di nascita', /\bnat[oa]\s+(?:il|a)\b|born (?:on|in)\b|date of birth|data di nascita|\b\d{1,2}[/.-]\d{1,2}[/.-](?:19|20)\d{2}\b/i],
  ['codice fiscale', /\b[A-Z]{6}\d{2}[A-EHLMPR-T]\d{2}[A-Z]\d{3}[A-Z]\b/i],
  ['indirizzo Gmail', /@(?:gmail|googlemail)\.com/i],
  ['indirizzo IP', /\b\d{1,3}(?:\.\d{1,3}){3}\b/],
  ['hostname interno noto', /nexus-core|\bohos\b|\.ts\.net\b|\.internal\b/i],
];
const testi = Object.fromEntries(Object.keys(file).map((p) => [p, leggi(p)]));

// Nomi veri delle macchine: modelli segreti dello scanner di build-kit, un'espressione per riga. Mai stampati.
const fileModelli = process.env.PUBLIC_SYNC_PATTERNS_FILE ?? join(homedir(), 'secrets', 'public-sync-patterns');
const caricaModelli = () => {
  if (!existsSync(fileModelli)) return null;
  return readFileSync(fileModelli, 'utf8').split('\n').map((r) => r.trim()).filter((s) => s && !s.startsWith('#')).map((s) => {
    try { return new RegExp(s, 'i'); } catch { return new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'); }
  });
};
const controllaTesto = (nome, testo, modelli, consentiEsempi = false) => {
  for (const [voce, re] of vietati) if (re.test(testo)) rosso(`${nome}: contiene ${voce}`);
  for (const m of testo.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) ?? []) {
    if (!/@metisnet\.dev$/i.test(m) && !(consentiEsempi && /@(example\.(com|org)|esempio\.it)$/i.test(m))) rosso(`${nome}: email fuori da metisnet.dev`);
  }
  modelli?.forEach((re, n) => { if (re.test(testo)) rosso(`${nome}: corrisponde al modello segreto n. ${n + 1}`); });
};

// --html <cartella>: gli stessi divieti sul testo visibile dell'HTML servito (scarica con prova-pagine.mjs).
// Fuori <script> e <style> (tranne JSON-LD) e fuori dagli attributi di disegno (d, points, transform, style): numeri
// del codice e delle curve SVG non sono telefoni. Segnaposto @example.com, @example.org, @esempio.it ammessi nei campi del modulo.
const iHtml = process.argv.indexOf('--html');
if (iHtml >= 0) {
  const cartellaHtml = process.argv[iHtml + 1];
  if (!cartellaHtml) { console.error('uso: --html <cartella>'); process.exit(2); }
  const modelli = caricaModelli();
  if (!modelli) console.log(`avviso: ${fileModelli} assente, hostname veri non controllati`);
  const visita = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? visita(join(d, e.name)) : [join(d, e.name)]));
  const files = visita(cartellaHtml).filter((f) => f.endsWith('.html'));
  if (files.length === 0) rosso(`${cartellaHtml}: nessuna pagina HTML`);
  for (const f of files) {
    const testo = readFileSync(f, 'utf8')
      .replace(/<(script|style)\b(?![^>]*ld\+json)[\s\S]*?<\/\1>/gi, ' ')
      .replace(/\s(?:d|points|transform|style|viewBox)="[^"]*"/g, ' ');
    controllaTesto(f.slice(cartellaHtml.length), testo, modelli, true);
  }
  if (errori.length) { console.error(errori.map((e) => `ROSSO ${e}`).join('\n')); process.exit(1); }
  console.log(`contenuti --html ok: ${files.length} pagine, ${modelli?.length ?? 0} modelli segreti`);
  process.exit(0);
}
const modelli = caricaModelli();
if (!modelli) console.log(`avviso: ${fileModelli} assente, hostname veri non controllati`);
for (const [p, testo] of Object.entries(testi)) controllaTesto(p, testo, modelli);

// 3. Coerenza di prodotti.json
const prodotti = dati['contenuti/prodotti.json'];
if (prodotti?.vetrina) {
  if (prodotti.vetrina[0]?.id !== 'kagami') rosso('prodotti.json: kagami deve essere il primo');
  const id = prodotti.vetrina.map((x) => x.id);
  if (new Set(id).size !== id.length) rosso('prodotti.json: id duplicati');
  for (const x of prodotti.vetrina) {
    const nomeRepo = x.repo.split('/')[1];
    if (prodotti.esclusi.includes(nomeRepo)) rosso(`prodotti.json: ${x.id} è anche fra gli esclusi`);
    for (const m of x.misure) {
      if (!m.fonte.startsWith(`https://raw.githubusercontent.com/${x.repo}/`)) rosso(`prodotti.json: ${x.id}/${m.id}: fonte di un altro repo`);
    }
  }
}

// 4. Ogni fonte risponde 200 e il valore compare nel file (1 richiesta al secondo per host)
let fonti = 0;
if (!offline && prodotti?.vetrina) {
  const ultima = new Map();
  for (const x of prodotti.vetrina) {
    for (const m of x.misure) {
      const host = new URL(m.fonte).host;
      const attesa = 1000 - (Date.now() - (ultima.get(host) ?? 0));
      if (attesa > 0) await new Promise((r) => setTimeout(r, attesa));
      ultima.set(host, Date.now());
      fonti++;
      try {
        const r = await fetch(m.fonte, { headers: { 'User-Agent': 'contenuti-check' }, signal: AbortSignal.timeout(20000) });
        if (r.status !== 200) { rosso(`${x.id}/${m.id}: fonte risponde ${r.status}`); continue; }
        if (!(await r.text()).includes(m.valore)) rosso(`${x.id}/${m.id}: il valore «${m.valore}» non compare nella fonte`);
      } catch (e) {
        rosso(`${x.id}/${m.id}: fonte non raggiungibile (${e.name})`);
      }
    }
  }
}

if (errori.length) {
  console.error(errori.map((e) => `ROSSO ${e}`).join('\n'));
  process.exit(1);
}
console.log(`contenuti ok: ${Object.keys(file).length} file, ${modelli?.length ?? 0} modelli segreti, ${offline ? 'fonti non controllate (--offline)' : `${fonti} fonti con 200 e valore presente`}`);
