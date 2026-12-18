// Uscite del compositore: storia locale, hash dell'ultima scrittura, scanner dei modelli vietati, KV.

import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const esegui = promisify(execFile);
const QUI = dirname(fileURLToPath(import.meta.url));
export const RADICE_SITO = join(QUI, "../../..");

export const cartellaStato = () =>
  process.env.VIVO_STATO_DIR || join(process.env.XDG_STATE_HOME || join(homedir(), ".local/state"), "vetrina-dati");

export function leggiJson(file, predefinito) {
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : predefinito;
}

/** Scrittura atomica (file temporaneo e rename): un timer interrotto non lascia JSON a metà. */
export function scriviJson(file, dati) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(`${file}.tmp`, JSON.stringify(dati));
  renameSync(`${file}.tmp`, file);
}

/** Hash del contenuto senza `generato_il`: cambia solo quando cambiano i dati, non l'orologio. */
export function hashChiave(valore) {
  const { generato_il, ...resto } = valore;
  return createHash("sha256").update(JSON.stringify(resto)).digest("hex");
}

/**
 * Scanner di build-kit (public-sync/sync.py, modelli del kit più quelli extra del proprietario).
 * Ritorna il numero di occorrenze; non stampa mai un valore. Senza i modelli extra rifiuta.
 */
export async function scansiona(testo) {
  const kit = process.env.BUILD_KIT_DIR || join(homedir(), "repos/build-kit");
  const extra = process.env.PUBLIC_SYNC_PATTERNS_FILE || join(homedir(), "secrets/public-sync-patterns");
  if (!existsSync(join(kit, "public-sync/sync.py"))) throw new Error("scanner: build-kit assente");
  if (!existsSync(extra)) throw new Error("scanner: modelli extra assenti");
  const figlio = esegui("python3", ["-I", join(QUI, "scansiona.py"), join(kit, "public-sync"), extra], {
    timeout: 30_000,
  });
  figlio.child.stdin.end(testo);
  const { stdout } = await figlio;
  const n = Number(stdout.trim());
  if (!Number.isInteger(n)) throw new Error("scanner: uscita non numerica");
  return n;
}

/**
 * Scrive una chiave nel namespace KV `VIVO` del wrangler.toml del sito: `locale` (sviluppo) o `remoto`.
 * VIVO_KV_PERSIST (solo locale) sposta lo stato di KV in un'altra cartella: lo usa scripts/prova-vivo-locale.sh.
 */
export async function scriviKv(chiave, valore, dove) {
  const bin = join(RADICE_SITO, "packages/vivo/node_modules/.bin/wrangler");
  const args = ["kv", "key", "put", chiave, valore, "--binding", "VIVO", "-c", join(RADICE_SITO, "wrangler.toml")];
  if (dove === "remoto") args.push("--remote");
  else args.push("--local", ...(process.env.VIVO_KV_PERSIST ? ["--persist-to", process.env.VIVO_KV_PERSIST] : []));
  await esegui(bin, args, { cwd: RADICE_SITO, timeout: 60_000 });
}
