#!/usr/bin/env node
// Lista di esposizione degli insight (handoff vetrina, DATI-VIVI.md §«Lista di esposizione»), la parte che si
// controlla a macchina: frontmatter `esposizione: verificata AAAA-MM-GG`, coppie en/it, niente IP, porte, percorsi,
// versioni, token né nomi DNS interni, scanner di build-kit con i modelli privati (nomi veri delle macchine),
// nessuna sequenza di dodici parole in comune con le bozze riservate degli articoli. La lettura umana resta.
// Uso: node scripts/controlla-insight.mjs   (INSIGHT_BOZZE=<cartella> per le bozze, default ~/repos/ergon/...)
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";

const radice = new URL("..", import.meta.url).pathname;
const cartella = join(radice, "apps/vetrina/src/content/insight");
const bozze = process.env.INSIGHT_BOZZE ?? join(homedir(), "repos/ergon/docs/visibilita/articoli");
const RISERVATE = ["techne", "metodo", "ai-stack", "hestia"];
const N = 12;

const errori = [];
const rosso = (file, msg) => errori.push(`${file}: ${msg}`);

// --blog: articoli non-bozza di apps/blog (sorgenti e dist) senza i nomi riservati. Le forme di VIETATI
// (versioni, percorsi) valgono per l'esposizione dell'infrastruttura, non per un articolo tecnico pubblico.
if (process.argv.includes("--blog")) {
  const posts = join(radice, "apps/blog/src/content/posts");
  const dist = join(radice, "apps/blog/dist");
  const nomi = new RegExp(RISERVATE.join("|"), "i");
  const visita = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? visita(join(d, e.name)) : [join(d, e.name)]));
  let n = 0;
  for (const f of existsSync(posts) ? readdirSync(posts).filter((x) => /\.mdx?$/.test(x)) : []) {
    const testo = readFileSync(join(posts, f), "utf8");
    if (/^draft: true$/m.test(testo.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "")) continue;
    n++;
    const m = testo.match(nomi);
    if (m) rosso(`posts/${f}`, `nome riservato: «${m[0]}»`);
  }
  for (const f of existsSync(dist) ? visita(dist).filter((x) => /\.(html|xml|json|txt)$/.test(x)) : []) {
    const m = readFileSync(f, "utf8").match(nomi);
    if (m) rosso(f.slice(radice.length), `nome riservato: «${m[0]}»`);
  }
  if (n === 0) rosso("posts/", "nessun articolo pubblicato");
  if (errori.length) {
    for (const e of errori) console.error(e);
    process.exit(1);
  }
  console.log(`controlla-insight --blog ok: ${n} articoli`);
  process.exit(0);
}

const parole = (testo) =>
  testo
    .toLowerCase()
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\]\([^)]*\)/g, " ")
    .match(/[\p{L}\p{N}']+/gu) ?? [];

const sequenze = (testo) => {
  const p = parole(testo);
  const s = new Set();
  for (let i = 0; i + N <= p.length; i++) s.add(p.slice(i, i + N).join(" "));
  return s;
};

// --html <cartella>: le pagine servite (scaricate da prova-pagine.mjs) non ripetono dodici parole di fila delle bozze
// riservate. Gli altri controlli guardano i sorgenti; questo guarda ciò che il visitatore riceve davvero.
const iHtml = process.argv.indexOf("--html");
if (iHtml >= 0) {
  const dir = process.argv[iHtml + 1];
  if (!dir || !existsSync(dir)) { console.error("uso: --html <cartella esistente>"); process.exit(2); }
  const visita = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? visita(join(d, e.name)) : [join(d, e.name)]));
  const pagine = visita(dir).filter((f) => f.endsWith(".html"));
  if (!pagine.length) rosso(dir, "nessuna pagina HTML");
  for (const b of RISERVATE) {
    const p = join(bozze, `${b}.md`);
    if (!existsSync(p)) { rosso(p, "bozza riservata mancante"); continue; }
    const seq = sequenze(readFileSync(p, "utf8"));
    for (const f of pagine) {
      const testo = readFileSync(f, "utf8").replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, " ");
      const n = [...sequenze(testo)].filter((x) => seq.has(x)).length;
      if (n) rosso(f.slice(dir.length), `${n} sequenze di ${N} parole in comune con la bozza ${b}`);
    }
  }
  if (errori.length) { for (const e of errori) console.error(`ROSSO ${e}`); process.exit(1); }
  console.log(`controlla-insight --html ok: ${pagine.length} pagine`);
  process.exit(0);
}

// Forme che non escono mai (punti 1 e 3 della lista): il controllo è largo, un falso allarme si riscrive.
const VIETATI = [
  [/\b\d{1,3}(\.\d{1,3}){3}\b/, "indirizzo IP"],
  [/\b[0-9a-f]{0,4}(:[0-9a-f]{0,4}){3,7}\b/i, "indirizzo IPv6"],
  [/\b(port|porta|porte|ports)\s+\d{2,5}\b|:\d{2,5}\b/i, "porta"],
  [/(^|[\s(`"'])(~\/|\/home\/|\/etc\/|\/var\/|\/opt\/|\/srv\/|\/root\/|\/usr\/)/m, "percorso di file"],
  [/\bv?\d+\.\d+\.\d+\b/, "versione"],
  [/\b[A-Za-z0-9_-]{32,}\b/, "possibile token o id"],
  [/\b[a-z0-9-]+\.(internal|lan|local|home|ts\.net)\b/i, "nome DNS interno"],
  [/\b(?!bonini\.|servizi\.)[a-z0-9-]+\.metisnet\.dev\b/i, "nome DNS del dominio fuori dalla vetrina"],
  [/\.(service|socket|timer)\b/, "nome di unità"],
];

if (!existsSync(cartella)) {
  console.error(`manca ${cartella}`);
  process.exit(1);
}
const file = {};
for (const lingua of ["en", "it"]) {
  const dir = join(cartella, lingua);
  file[lingua] = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".mdx")).sort() : [];
}
for (const f of file.en) if (!file.it.includes(f)) rosso(`it/${f}`, "manca il riassunto in italiano");
for (const f of file.it) if (!file.en.includes(f)) rosso(`en/${f}`, "manca la pagina in inglese");

const oggi = new Date().toISOString().slice(0, 10);
const testi = [];
for (const lingua of ["en", "it"]) {
  for (const f of file[lingua]) {
    const nome = `${lingua}/${f}`;
    const testo = readFileSync(join(cartella, lingua, f), "utf8");
    testi.push([nome, testo]);
    const fm = testo.match(/^---\n([\s\S]*?)\n---\n/)?.[1];
    if (!fm) {
      rosso(nome, "frontmatter assente");
      continue;
    }
    const data = fm.match(/^esposizione: verificata (\d{4}-\d{2}-\d{2})$/m)?.[1];
    if (!data) rosso(nome, "manca `esposizione: verificata AAAA-MM-GG`");
    else if (data > oggi) rosso(nome, `esposizione verificata nel futuro (${data})`);
    if (!new RegExp(`^lingua: ${lingua}$`, "m").test(fm)) rosso(nome, `lingua diversa da ${lingua}`);
    if (!/^[a-z0-9-]+\.mdx$/.test(f)) rosso(nome, "nome di file non adatto a uno slug");
    for (const [re, cosa] of VIETATI) {
      const m = testo.match(re);
      if (m) rosso(nome, `${cosa}: «${m[0].trim()}»`);
    }
  }
}
if (file.en.length === 0) rosso("en/", "nessun insight");

// «Come è fatto» (P-08) racconta lo stesso sistema: stesse forme vietate e stesso confronto con le bozze.
const comeFatto = join(radice, "apps/vetrina/src/content/come-e-fatto");
for (const f of existsSync(comeFatto) ? readdirSync(comeFatto).filter((x) => x.endsWith(".mdx")) : []) {
  const nome = `come-e-fatto/${f}`;
  const testo = readFileSync(join(comeFatto, f), "utf8");
  testi.push([nome, testo]);
  for (const [re, cosa] of VIETATI) {
    const m = testo.match(re);
    if (m) rosso(nome, `${cosa}: «${m[0].trim()}»`);
  }
}

// Dodici parole in comune con le bozze riservate (punto 7): mai saltato, una cartella mancante è rosso.
if (!existsSync(bozze)) rosso(bozze, "bozze riservate non trovate (INSIGHT_BOZZE)");
else {
  const riservate = new Map();
  for (const b of RISERVATE) {
    const p = join(bozze, `${b}.md`);
    if (!existsSync(p)) rosso(p, "bozza riservata mancante");
    else riservate.set(b, sequenze(readFileSync(p, "utf8")));
  }
  for (const [nome, testo] of testi) {
    for (const [b, seq] of riservate) {
      const comuni = [...sequenze(testo)].filter((s) => seq.has(s));
      if (comuni.length) rosso(nome, `${comuni.length} sequenze di ${N} parole in comune con la bozza ${b}`);
    }
  }
}

// Scanner di build-kit con i modelli privati (punto 2: nomi veri delle macchine). Stampa solo i conteggi.
const kit = join(homedir(), "repos/build-kit/public-sync/sync.py");
const modelli = process.env.PUBLIC_SYNC_PATTERNS_FILE ?? join(homedir(), "secrets/public-sync-patterns");
if (!existsSync(kit) || !existsSync(modelli)) rosso("scanner", "build-kit o modelli privati non trovati");
else {
  const tmp = mkdtempSync(join(tmpdir(), "insight-"));
  try {
    cpSync(cartella, join(tmp, "insight"), { recursive: true });
    const git = (...a) => execFileSync("git", ["-C", tmp, ...a], { stdio: "ignore" });
    git("init", "-q");
    git("add", "-A");
    git("-c", "user.name=v", "-c", "user.email=v@v", "commit", "-qm", "s");
    let uscita = "";
    try {
      // sync.py legge i modelli privati solo da --extra-patterns (la variabile d'ambiente la usano le guardie).
      uscita = execFileSync("python3", [kit, "scan", "--extra-patterns", modelli, "HEAD"], {
        cwd: tmp,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      });
    } catch (e) {
      uscita = e.stdout ?? "";
    }
    const n = uscita.split("\n").filter((r) => /^\| `/.test(r)).length;
    if (n) rosso("scanner", `${n} segnalazioni`);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

if (errori.length) {
  for (const e of errori) console.error(e);
  console.error(`controlla-insight: ${errori.length} errori`);
  process.exit(1);
}
console.log(`controlla-insight ok: ${file.en.length} pagine en, ${file.it.length} riassunti it`);
