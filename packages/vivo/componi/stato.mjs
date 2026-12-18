// Chiave `stato` dalla pagina di stato pubblica di Iris (PublicStatusPage, iris-views/src/status_page.rs).
// Funzioni pure: l'ora, la storia dei campioni e la mappa dei gruppi arrivano da fuori.
// Regole (handoff DATI-VIVI.md §Cosa non esce mai): solo i gruppi della mappa, nessun check singolo,
// ritardo di almeno 15 minuti, disponibilità a 0,1 %, incidenti solo chiusi, date al giorno.

export const RITARDO_MIN = 15;
const GIORNO_MS = 86_400_000;
const CAMPIONI_TENUTI_MS = 2 * 3_600_000;
const FINESTRE = { g7: "7d", g30: "30d", g90: "90d" };
// Lettera di giorni90 e gravità: il giorno prende la peggiore misurata.
const LETTERA = { operativo: "o", degradato: "d", interrotto: "i", sconosciuto: "n" };
const GRAVITA = { n: 0, o: 1, d: 2, i: 3 };

export const arrotonda5 = (ms) => Math.floor(ms / 300_000) * 300_000;
export const istante5 = (ms) => new Date(arrotonda5(ms)).toISOString().replace(/\.\d{3}Z$/, "Z");
export const giorno = (ms) => new Date(ms).toISOString().slice(0, 10);
const percento = (r) => (r === null || r === undefined ? null : Math.round(r * 1000) / 10);

/** Stato di un gruppo dai suoi check. Manutenzione = degradato; un esito non letto non è «su». */
export function statoGruppo(checks) {
  const conta = { up: 0, down: 0, maintenance: 0, unknown: 0 };
  for (const c of checks) conta[c.state in conta ? c.state : "unknown"]++;
  const misurati = conta.up + conta.down + conta.maintenance;
  let stato;
  if (misurati === 0) stato = "sconosciuto";
  else if (conta.down === misurati) stato = "interrotto";
  else if (conta.down > 0 || conta.maintenance > 0) stato = "degradato";
  else stato = "operativo";
  return { stato, su: misurati === 0 ? null : conta.up, totale: checks.length };
}

/** Media delle disponibilità misurate dei check, per finestra; null se nessuna è misurata. */
export function disponibilita(checks) {
  const out = {};
  for (const [k, w] of Object.entries(FINESTRE)) {
    const r = checks.map((c) => c.uptime?.find((u) => u.window === w)?.ratio).filter((x) => typeof x === "number");
    out[k] = r.length ? percento(r.reduce((a, b) => a + b, 0) / r.length) : null;
  }
  return out;
}

/** Campione di adesso: un elemento per gruppo della mappa presente nella pagina di Iris. */
export function campione(pagina, mappa, ora) {
  const gruppi = [];
  for (const g of pagina.groups ?? []) {
    const m = mappa[g.name];
    if (!m) continue;
    gruppi.push({ id: m.id, ...statoGruppo(g.checks ?? []), disponibilita: disponibilita(g.checks ?? []) });
  }
  return { t: ora, gruppi };
}

/** Nomi dei gruppi di Iris che non stanno nella mappa: non escono, si contano. */
export const gruppiIgnorati = (pagina, mappa) => (pagina.groups ?? []).filter((g) => !mappa[g.name]).length;

/** Aggiunge il campione (se c'è) alla storia e toglie i campioni oltre le due ore. */
export function aggiornaCampioni(campioni, nuovo, ora) {
  const tenuti = campioni.filter((c) => c.t > ora - CAMPIONI_TENUTI_MS && c.t <= ora);
  return nuovo ? [...tenuti, nuovo] : tenuti;
}

/** Il più recente campione vecchio di almeno RITARDO_MIN: è quello che si pubblica. */
export const campionePubblicabile = (campioni, ora) =>
  campioni.filter((c) => c.t <= ora - RITARDO_MIN * 60_000).sort((a, b) => b.t - a.t)[0] ?? null;

/** Storia dei giorni: { "AAAA-MM-GG": { id: lettera } }, la lettera peggiore del giorno, 90 giorni. */
export function aggiornaGiorni(giorni, pubblicato, ora) {
  const out = {};
  const limite = giorno(ora - 89 * GIORNO_MS);
  for (const [d, v] of Object.entries(giorni)) if (d >= limite) out[d] = { ...v };
  if (pubblicato) {
    const d = giorno(pubblicato.t);
    out[d] ??= {};
    for (const g of pubblicato.gruppi) {
      const l = LETTERA[g.stato];
      if ((GRAVITA[out[d][g.id]] ?? -1) < GRAVITA[l]) out[d][g.id] = l;
    }
  }
  return out;
}

export function giorni90(giorni, id, ora) {
  let s = "";
  for (let i = 89; i >= 0; i--) s += giorni[giorno(ora - i * GIORNO_MS)]?.[id] ?? "n";
  return s;
}

/** Incidenti chiusi, i più recenti, titolo scritto a mano in Iris (uguale nelle due lingue), date al giorno. */
export function incidenti(lista) {
  return (lista ?? [])
    .filter((i) => typeof i.closed_at === "number" && i.closed_at >= i.opened_at && i.title?.trim())
    .sort((a, b) => b.closed_at - a.closed_at)
    .slice(0, 10)
    .map((i) => {
      const t = i.title.trim().slice(0, 200);
      return { titolo: { en: t, it: t }, aperto_il: giorno(i.opened_at * 1000), chiuso_il: giorno(i.closed_at * 1000) };
    });
}

/**
 * Compone la chiave `stato`. `pagina` è null se Iris non si è letto: allora nessun campione nuovo,
 * e senza campioni pubblicabili ogni gruppo della mappa è «sconosciuto».
 * Ritorna { stato, campioni, giorni, ignorati } (le ultime tre vanno salvate dal chiamante).
 */
export function componiStato({ pagina, mappa, campioni = [], giorni = {}, ora }) {
  const nuovo = pagina ? campione(pagina, mappa, ora) : null;
  const tenuti = aggiornaCampioni(campioni, nuovo, ora);
  const pub = campionePubblicabile(tenuti, ora);
  const storia = aggiornaGiorni(giorni, pub, ora);
  const ordine = [...new Map(Object.values(mappa).map((m) => [m.id, m])).values()];
  const gruppi = ordine.slice(0, 12).map((m) => {
    const g = pub?.gruppi.find((x) => x.id === m.id);
    return {
      id: m.id,
      nome: { en: m.en, it: m.it },
      stato: g?.stato ?? "sconosciuto",
      su: g ? g.su : null,
      totale: g?.totale ?? 0,
      disponibilita: g?.disponibilita ?? { g7: null, g30: null, g90: null },
      giorni90: giorni90(storia, m.id, ora),
    };
  });
  const stato = {
    v: 1,
    generato_il: istante5(ora),
    ritardo_min: RITARDO_MIN,
    gruppi,
    incidenti: pagina ? incidenti(pagina.incidents) : [],
  };
  return { stato, campioni: tenuti, giorni: storia, ignorati: pagina ? gruppiIgnorati(pagina, mappa) : 0 };
}
