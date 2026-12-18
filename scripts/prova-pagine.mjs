#!/usr/bin/env node
// Prova delle pagine sul sito pubblicato (V5-01), sola lettura (GET/HEAD): scarica da /, /en/ e /it/ tutte le pagine e
// le risorse interne raggiungibili, controlla stato, tipo, intestazioni, link rotti e modulo di contatto, e salva i
// testi in <cartella> per gli scanner (scripts/scansiona.sh, controlla-contenuti.mjs --html).
// Uso: node scripts/prova-pagine.mjs <url di base> <cartella> [--modo anteprima|produzione]
//   modo di default: «anteprima» se l'host contiene «anteprima», altrimenti «produzione».
//   anteprima: X-Robots-Tag noindex ovunque e modulo in demo (nessuna email vera); produzione: noindex assente,
//   modulo con chiave Turnstile.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const args = process.argv.slice(2);
const i = args.indexOf('--modo');
let modo = i >= 0 ? args.splice(i, 2)[1] : null;
const [baseArg, cartella] = args;
if (!baseArg || !cartella) { console.error('uso: prova-pagine.mjs <url> <cartella> [--modo anteprima|produzione]'); process.exit(2); }
const base = new URL(baseArg.replace(/\/+$/, '') + '/');
modo ??= base.hostname.includes('anteprima') ? 'anteprima' : 'produzione';
if (!['anteprima', 'produzione'].includes(modo)) { console.error(`modo sconosciuto: ${modo}`); process.exit(2); }

const errori = [];
const ko = (m) => errori.push(m);
const visti = new Set();
const coda = ['/', '/en/', '/it/'];
const TESTO = /^(text\/|application\/(json|javascript|xml)|image\/svg)/;
const MAX = 400;
let pagine = 0, risorse = 0, moduli = 0;

const controllaIntestazioni = (url, h) => {
  const x = h.get('x-robots-tag') ?? '';
  if (modo === 'anteprima' && !/noindex/i.test(x)) ko(`${url}: manca X-Robots-Tag noindex (anteprima)`);
  if (modo === 'produzione' && /noindex/i.test(x)) ko(`${url}: X-Robots-Tag noindex sul sito vivo`);
  if (h.get('set-cookie')) ko(`${url}: Set-Cookie su un contenuto statico`);
  if (h.get('access-control-allow-origin')) ko(`${url}: Access-Control-Allow-Origin su un contenuto statico`);
};

while (coda.length && visti.size < MAX) {
  const percorso = coda.shift();
  if (visti.has(percorso)) continue;
  visti.add(percorso);
  const url = new URL(percorso, base);
  let r = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(30000) }).catch((e) => ({ errore: e.name }));
  if (r.errore) { ko(`${percorso}: non raggiungibile (${r.errore})`); continue; }
  // un link ai vecchi indirizzi dei servizi è lecito: la prova dei redirect (prova-redirect.sh) ne controlla la destinazione
  if (r.status === 301 && new URL(r.headers.get('location') ?? '', url).host === 'servizi.metisnet.dev') { await r.body?.cancel(); continue; }
  if (r.status !== 200) { ko(`${percorso}: risponde ${r.status}`); await r.body?.cancel(); continue; }
  controllaIntestazioni(percorso, r.headers);
  const tipo = (r.headers.get('content-type') ?? '').split(';')[0].trim();
  if (!TESTO.test(tipo)) { risorse++; await r.body?.cancel(); continue; }   // binari: basta lo stato
  const testo = await r.text();
  const file = join(cartella, percorso.endsWith('/') ? percorso + 'index.html' : percorso);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, testo);
  if (tipo !== 'text/html') { risorse++; continue; }
  pagine++;
  if (!/<title>[^<]+<\/title>/i.test(testo)) ko(`${percorso}: titolo assente`);
  for (const f of testo.matchAll(/<form\b[^>]*>/gi)) {
    moduli++;
    const t = f[0];
    if (!/\baction="\/invia"/.test(t)) ko(`${percorso}: modulo con action diversa da /invia`);
    if (!/\bmethod="POST"/i.test(t)) ko(`${percorso}: modulo non POST`);
    const demo = t.match(/\bdata-modo-demo="(true|false)"/)?.[1];
    const atteso = modo === 'anteprima' ? 'true' : 'false';
    if (demo !== atteso) ko(`${percorso}: data-modo-demo=${demo}, atteso ${atteso} (${modo})`);
  }
  for (const m of testo.matchAll(/\b(?:href|src)="([^"#]+)(?:#[^"]*)?"/g)) {
    let u;
    try { u = new URL(m[1].replace(/&amp;/g, '&'), url); } catch { continue; }
    if (u.origin !== base.origin || /^\/(invia|api\/)/.test(u.pathname)) continue;
    if (!visti.has(u.pathname + u.search)) coda.push(u.pathname + u.search);
  }
}
if (visti.size >= MAX) ko(`più di ${MAX} indirizzi: la scansione si è fermata`);
if (pagine < 3) ko(`solo ${pagine} pagine scaricate`);
if (moduli === 0) ko('nessun modulo di contatto trovato nell\'HTML servito');

if (errori.length) { console.error(errori.map((e) => `KO  ${e}`).join('\n')); process.exit(1); }
console.log(`prova-pagine ok (${modo}): ${pagine} pagine, ${risorse} risorse, ${moduli} moduli`);
