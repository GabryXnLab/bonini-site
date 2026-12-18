// Serve solo GET /api/v1/vivo.json dalla copia di bordo in KV. Nessun segreto, nessuna chiamata verso l'esterno.
// Gli asset statici non passano di qui (run_worker_first spento): qui arrivano solo i percorsi che non sono file.

export interface Env {
  VIVO: KVNamespace;
}

const PERCORSO = "/api/v1/vivo.json";
// Chiave di cache fissa: host e parametri della richiesta non la cambiano.
const CHIAVE_CACHE = `https://vivo.invalid${PERCORSO}`;
const INTESTAZIONI = {
  "content-type": "application/json; charset=utf-8",
  "x-content-type-options": "nosniff",
};

function risposta(corpo: string | null, status: number, extra: Record<string, string> = {}): Response {
  return new Response(corpo, { status, headers: { ...INTESTAZIONI, ...extra } });
}

async function gestisci(richiesta: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  if (new URL(richiesta.url).pathname !== PERCORSO) return new Response("Not found", { status: 404 });
  if (richiesta.method !== "GET") return risposta('{"errore":"metodo"}', 405, { allow: "GET" });

  const cache = caches.default;
  const chiave = new Request(CHIAVE_CACHE);
  const nota = await cache.match(chiave);
  if (nota) return nota;

  const [stato, lento] = await Promise.all([env.VIVO.get("stato"), env.VIVO.get("lento")]);
  if (stato === null || lento === null) {
    // Non si mette in cache: appena il compositore scrive, la prossima richiesta lo vede.
    return risposta('{"errore":"non-disponibile"}', 503, { "retry-after": "60", "cache-control": "no-store" });
  }
  const corpo = `{"stato":${stato},"lento":${lento}}`;
  const ok = risposta(corpo, 200, { "cache-control": "public, max-age=60" });
  ctx.waitUntil(cache.put(chiave, ok.clone()));
    return ok;
}

export default { fetch: gestisci } satisfies ExportedHandler<Env>;
