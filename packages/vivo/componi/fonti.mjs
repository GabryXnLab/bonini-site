// Lettura delle fonti. Nessuna di queste funzioni scrive: ritornano dati o lanciano un errore,
// e il chiamante tratta l'errore come «fonte non letta» (stato sconosciuto, mai «assente»).
// Segreti (DATI-VIVI.md §Fonti, decisione V3-00): token in ~/secrets/vetrina/*.env in produzione;
// in sviluppo GitHub passa da `gh` del proprietario, solo in locale, e Iris da un file simulato.

import { execFile } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { promisify } from "node:util";

const esegui = promisify(execFile);
const ATTESA_MS = 20_000;

/** Legge VAR=valore da un file .env, senza esporlo nell'ambiente del processo. */
export function leggiEnv(file, chiave) {
  if (!existsSync(file)) return null;
  for (const riga of readFileSync(file, "utf8").split("\n")) {
    const m = riga.match(/^\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*"?([^"\n]*)"?\s*$/);
    if (m && m[1] === chiave) return m[2] || null;
  }
  return null;
}

export const segreto = (nome, chiave) => leggiEnv(`${homedir()}/secrets/vetrina/${nome}.env`, chiave);

/** Pagina di stato di Iris: da file (sviluppo, prove) o dall'hub in loopback col token `read`. */
export async function leggiIris({ file, url, token }) {
  if (file) return JSON.parse(readFileSync(file, "utf8"));
  if (!token) throw new Error("Iris: nessun token (~/secrets/vetrina/iris.env) e nessun --iris <file>");
  if (!/^http:\/\/127\.0\.0\.1:\d+\//.test(url)) throw new Error("Iris: solo in loopback");
  const r = await fetch(url, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(ATTESA_MS) });
  if (!r.ok) throw new Error(`Iris: HTTP ${r.status}`);
  return r.json();
}

/** Client GitHub minimo: token a grana fine se c'è, altrimenti `gh` (solo sviluppo locale). */
export function clientGithub(token) {
  if (token) {
    const chiama = async (path, init = {}) => {
      const r = await fetch(`https://api.github.com/${path}`, {
        ...init,
        headers: { authorization: `Bearer ${token}`, accept: "application/vnd.github+json", "user-agent": "vivo-componi" },
        signal: AbortSignal.timeout(ATTESA_MS),
      });
      if (!r.ok) throw new Error(`GitHub: HTTP ${r.status} su ${path.split("?")[0]}`);
      return r.json();
    };
    return {
      rest: (path) => chiama(path),
      graphql: (query) => chiama("graphql", { method: "POST", body: JSON.stringify({ query }) }),
    };
  }
  const gh = async (args) => JSON.parse((await esegui("gh", ["api", ...args], { maxBuffer: 16 << 20, timeout: ATTESA_MS })).stdout);
  return { rest: (path) => gh([path]), graphql: (query) => gh(["graphql", "-f", `query=${query}`]) };
}

const QUERY_REPO = (org, dopo) => `{
  organization(login: "${org}") {
    repositories(first: 100, privacy: PUBLIC${dopo ? `, after: "${dopo}"` : ""}) {
      pageInfo { hasNextPage endCursor }
      nodes { name description isPrivate isFork isArchived isEmpty pushedAt stargazerCount
              primaryLanguage { name } latestRelease { tagName publishedAt } }
    }
  }
}`;
const QUERY_ATTIVITA = `{ viewer { contributionsCollection { contributionCalendar {
  weeks { contributionDays { date contributionCount } } } } } }`;

/**
 * Dati di GitHub nella forma di lento.mjs: { org, repos, giorni, ci }.
 * `vetrina`: nomi dei repo di cui leggere la CI degli ultimi 30 giorni (una chiamata per repo).
 */
export async function leggiGithub({ client, org, vetrina, ora }) {
  if (!/^[A-Za-z0-9-]{1,39}$/.test(org)) throw new Error("GitHub: organizzazione non valida");
  const repos = [];
  for (let dopo = null, pagine = 0; pagine < 5; pagine++) {
    const d = (await client.graphql(QUERY_REPO(org, dopo))).data.organization.repositories;
    for (const n of d.nodes)
      repos.push({
        nome: n.name,
        privato: n.isPrivate,
        fork: n.isFork,
        archiviato: n.isArchived,
        vuoto: n.isEmpty,
        descrizione: n.description ?? "",
        linguaggio: n.primaryLanguage?.name ?? null,
        aggiornato_il: n.pushedAt,
        stelle: n.stargazerCount,
        rilascio: n.latestRelease ? { tag: n.latestRelease.tagName, data: n.latestRelease.publishedAt } : null,
      });
    if (!d.pageInfo.hasNextPage) break;
    dopo = d.pageInfo.endCursor;
  }
  const settimane = (await client.graphql(QUERY_ATTIVITA)).data.viewer.contributionsCollection.contributionCalendar.weeks;
  const giorni = settimane.flatMap((w) => w.contributionDays.map((g) => ({ date: g.date, count: g.contributionCount })));
  const dal = new Date(ora - 30 * 86_400_000).toISOString().slice(0, 10);
  const ci = {};
  for (const nome of vetrina) {
    if (!repos.some((r) => r.nome === nome)) continue;
    try {
      const d = await client.rest(`repos/${org}/${nome}/actions/runs?per_page=100&created=%3E%3D${dal}`);
      ci[nome] = d.workflow_runs.map((r) => r.conclusion);
    } catch {
      ci[nome] = null; // non letta: «sconosciuto», non «nessuna CI»
    }
  }
  return { org, repos, giorni, ci };
}
