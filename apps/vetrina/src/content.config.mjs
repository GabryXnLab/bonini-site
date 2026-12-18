import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const privacy = defineCollection({
  loader: glob({ pattern: "*.md", base: "./src/content/privacy" }),
  schema: z.object({
    lingua: z.enum(["it", "en"]),
    titolo: z.string(),
    descrizione: z.string(),
    aggiornata: z.string(),
    rivisto_da_professionista: z.boolean(),
  }),
});

// Insight (P-06): pagina intera in inglese, riassunto in italiano; stesso nome di file (slug) nelle due lingue; l'id è «<lingua>/<slug>».
// La lista di esposizione (handoff vetrina DATI-VIVI.md) la controlla scripts/controlla-insight.mjs.
const testo = z.union([z.string(), z.object({ en: z.string(), it: z.string() })]);
const insight = defineCollection({
  loader: glob({ pattern: "*/*.mdx", base: "./src/content/insight" }),
  schema: z.object({
    lingua: z.enum(["it", "en"]),
    ordine: z.number().int(),
    titolo: z.string(),
    dettaglio: z.string(),
    punti: z.array(z.string()).min(1),
    riassunto: z.boolean(),
    esposizione: z.string().regex(/^verificata \d{4}-\d{2}-\d{2}$/),
    fonti: z.array(z.object({ testo: z.string(), url: z.string().url() })).min(1),
    diagramma: z.object({ tipo: z.enum(["flusso", "confronto", "barre", "mappa"]), etichetta: testo }).passthrough(),
  }),
});

// «Come è fatto» (P-08): una pagina per lingua, stesso schema della privacy.
const comeFatto = defineCollection({
  loader: glob({ pattern: "*.mdx", base: "./src/content/come-e-fatto" }),
  schema: z.object({
    lingua: z.enum(["it", "en"]),
    titolo: z.string(),
    descrizione: z.string(),
    aggiornata: z.string(),
  }),
});

export const collections = { privacy, insight, comeFatto };
