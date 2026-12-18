import { env, createExecutionContext, waitOnExecutionContext } from "cloudflare:test";
import { beforeEach, describe, expect, it } from "vitest";
import worker from "../src/index";
import fresca from "../../demo/fresca.json";

declare global {
  namespace Cloudflare {
    interface Env { VIVO: KVNamespace }
  }
}

const BASE = "https://bonini.metisnet.dev";

async function chiama(url: string, metodo = "GET") {
  const ctx = createExecutionContext();
  const r = await worker.fetch(new Request(url, { method: metodo }), env, ctx);
  await waitOnExecutionContext(ctx);
  return r;
}

beforeEach(async () => {
  await env.VIVO.delete("stato");
  await env.VIVO.delete("lento");
  await caches.default.delete(new Request("https://vivo.invalid/api/v1/vivo.json"));
});

async function popola() {
  await env.VIVO.put("stato", JSON.stringify(fresca.stato));
  await env.VIVO.put("lento", JSON.stringify(fresca.lento));
}

describe("GET /api/v1/vivo.json", () => {
  it("risponde dal KV con max-age 60, senza CORS né cookie", async () => {
    await popola();
    const r = await chiama(`${BASE}/api/v1/vivo.json`);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual(fresca);
    expect(r.headers.get("cache-control")).toBe("public, max-age=60");
    expect(r.headers.get("content-type")).toContain("application/json");
    expect(r.headers.get("access-control-allow-origin")).toBeNull();
    expect(r.headers.get("set-cookie")).toBeNull();
    expect(r.headers.get("vary")).toBeNull();
  });

  it("KV vuoto: 503 definito, non in cache", async () => {
    const r = await chiama(`${BASE}/api/v1/vivo.json`);
    expect(r.status).toBe(503);
    expect(await r.json()).toEqual({ errore: "non-disponibile" });
    expect(r.headers.get("retry-after")).toBe("60");
    expect(r.headers.get("cache-control")).toBe("no-store");
    await popola();
    expect((await chiama(`${BASE}/api/v1/vivo.json`)).status).toBe(200);
  });

  it("una sola delle due chiavi: 503", async () => {
    await env.VIVO.put("stato", JSON.stringify(fresca.stato));
    expect((await chiama(`${BASE}/api/v1/vivo.json`)).status).toBe(503);
  });

  it.each(["POST", "PUT", "DELETE", "PATCH", "OPTIONS"])("%s: 405 con Allow GET", async (m) => {
    await popola();
    const r = await chiama(`${BASE}/api/v1/vivo.json`, m);
    expect(r.status).toBe(405);
    expect(r.headers.get("allow")).toBe("GET");
    expect(r.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("parametri e host ignorati: stessa chiave di cache", async () => {
    await popola();
    const a = await chiama(`${BASE}/api/v1/vivo.json`);
    const corpoA = await a.text();
    // il KV cambia, ma la cache regge: ogni variante di URL riceve la copia già messa
    await env.VIVO.put("stato", JSON.stringify({ ...fresca.stato, ritardo_min: 999 }));
    for (const url of [`${BASE}/api/v1/vivo.json?x=1`, `${BASE}/api/v1/vivo.json?cb=${Date.now()}&a=b`, "https://altro.example.org/api/v1/vivo.json?z"]) {
      const r = await chiama(url);
      expect(r.status).toBe(200);
      expect(await r.text()).toBe(corpoA);
    }
  });

  it("un percorso diverso non è servito (404, KV non letto)", async () => {
    await popola();
    for (const p of ["/", "/api/v1/vivo.json/", "/api/v1/altro.json", "/api/v1/vivo.jsonx"]) {
      expect((await chiama(`${BASE}${p}`)).status).toBe(404);
    }
    expect((await chiama(`${BASE}/api/v1/altro.json`, "POST")).status).toBe(404);
  });
});
