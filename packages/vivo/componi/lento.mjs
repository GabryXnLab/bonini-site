// Chiave `lento`: prodotti open source dai repo pubblici dell'organizzazione, attività per settimana,
// misure di contenuti/prodotti.json, registro «ora» di contenuti/registro.json. Funzioni pure.
// Regole (DATI-VIVI.md §Fonti, §Cosa non esce mai): solo repo già pubblici; fuori vuoti, senza descrizione,
// archiviati, fork ed esclusi; dei privati un solo numero per settimana, con 48 ore di ritardo; stelle da 10.

import { istante5, giorno } from "./stato.mjs";

const GIORNO_MS = 86_400_000;

/** Settimana ISO 8601 di un giorno "AAAA-MM-GG" → "AAAA-Www". */
export function settimanaIso(g) {
  const d = new Date(`${g}T00:00:00Z`);
  const dow = (d.getUTCDay() + 6) % 7; // lunedì = 0
  d.setUTCDate(d.getUTCDate() - dow + 3); // giovedì della stessa settimana
  const anno = d.getUTCFullYear();
  const n = Math.ceil(((d - Date.UTC(anno, 0, 1)) / GIORNO_MS + 1) / 7);
  return `${anno}-W${String(n).padStart(2, "0")}`;
}

/** Solo settimane intere finite da almeno 48 ore (la domenica ≤ oggi − 2), al più 52, dalla più vecchia. */
export function settimane(giorni, ora) {
  const oggi = new Date(`${giorno(ora)}T00:00:00Z`);
  const dow = (oggi.getUTCDay() + 6) % 7;
  // ultima domenica con almeno due giorni pieni dopo
  let domenica = new Date(oggi - (dow + 1) * GIORNO_MS);
  if (oggi - domenica < 2 * GIORNO_MS) domenica = new Date(domenica - 7 * GIORNO_MS);
  const fine = giorno(+domenica);
  const per = new Map();
  for (const { date, count } of giorni) {
    if (date > fine) continue;
    const s = settimanaIso(date);
    per.set(s, (per.get(s) ?? 0) + count);
  }
  return [...per.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .slice(-52)
    .map(([settimana, contributi]) => ({ settimana, contributi: Math.min(contributi, 100000) }));
}

export const idDaNome = (nome) =>
  nome.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 32).replace(/-+$/, "") || "repo";

/** "16 383" → 16383; ciò che non è un numero → null. */
export function numero(v) {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v !== "string") return null;
  const s = v.replace(/[\s  ]/g, "").replace(",", ".");
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : null;
}

/** Esito della CI sugli ultimi 30 giorni dalle conclusioni dei run; null senza run. */
export function esitoCi(conclusioni) {
  if (conclusioni === null || conclusioni === undefined) return { esito_30g: "sconosciuto" };
  const finiti = conclusioni.filter((c) => c === "success" || c === "failure" || c === "timed_out");
  if (!finiti.length) return null;
  const rossi = finiti.filter((c) => c !== "success").length;
  if (rossi === 0) return { esito_30g: "ok" };
  return { esito_30g: finiti[0] === "success" ? "instabile" : "rosso" };
}

const misura = (m) => ({
  id: m.id,
  valore: numero(m.valore),
  unita: String(m.unita ?? "").slice(0, 32),
  fonte: m.fonte,
  misurato_il: m.misurato_il,
  esito: numero(m.valore) === null && m.esito === "ok" ? "non_misurato" : m.esito,
});

/**
 * Prodotti dai repo pubblici. `repos`: [{ nome, privato, fork, archiviato, vuoto, descrizione, linguaggio,
 * aggiornato_il (ISO), stelle, rilascio: {tag, data}|null }]; `ci`: { nome: [conclusioni] | null }.
 */
export function prodotti({ org, repos, ci = {}, catalogo }) {
  const esclusi = new Set(catalogo.esclusi ?? []);
  const vetrina = new Map((catalogo.vetrina ?? []).map((p) => [p.repo, p]));
  const out = [];
  for (const r of repos) {
    const repo = `${org}/${r.nome}`;
    if (r.privato || r.fork || r.archiviato || r.vuoto || !r.descrizione?.trim() || esclusi.has(r.nome)) continue;
    const v = vetrina.get(repo);
    out.push({
      id: v?.id ?? idDaNome(r.nome),
      repo,
      descrizione: r.descrizione.trim().slice(0, 200),
      linguaggio: r.linguaggio ? r.linguaggio.slice(0, 32) : null,
      in_vetrina: Boolean(v),
      ultimo_rilascio: r.rilascio ? { tag: r.rilascio.tag.slice(0, 64), data: r.rilascio.data.slice(0, 10) } : null,
      aggiornato_il: r.aggiornato_il.slice(0, 10),
      stelle: r.stelle >= 10 ? r.stelle : null,
      ci: v && r.nome in ci ? esitoCi(ci[r.nome]) : null,
      misure: (v?.misure ?? []).slice(0, 12).map(misura),
    });
  }
  out.sort((a, b) => Number(b.in_vetrina) - Number(a.in_vetrina) || (a.aggiornato_il < b.aggiornato_il ? 1 : -1));
  return out.slice(0, 30);
}

export const ora10 = (registro) =>
  [...registro]
    .sort((a, b) => (a.data < b.data ? 1 : -1))
    .slice(0, 10)
    .map((r) => ({ data: r.data, testo: { en: r.testo.en.slice(0, 200), it: r.testo.it.slice(0, 200) } }));

/** `github` è null se GitHub non si è letto: allora prodotti e attività vuoti, il resto resta. */
export function componiLento({ github, catalogo, registro, ora }) {
  return {
    v: 1,
    generato_il: istante5(ora),
    attivita: { settimane: github ? settimane(github.giorni, ora) : [] },
    prodotti: github ? prodotti({ org: github.org, repos: github.repos, ci: github.ci, catalogo }) : [],
    ora: ora10(registro),
  };
}
