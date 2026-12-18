import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const posts = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/posts" }),
  schema: z.object({
    titolo: z.string().min(1),
    descrizione: z.string().min(1),
    data: z.coerce.date(),
    aggiornata: z.coerce.date().optional(),
    tag: z.array(z.string().min(1)).default([]),
    draft: z.boolean().default(false),
    discussione: z.string().url().optional(),
    canonical: z.string().url().optional(),
  }),
});

export const collections = { posts };
