import { getCollection } from "astro:content";

/** Insight di una lingua in ordine, con i campi che usano indice, pannello e pagina. */
export async function caricaInsight(lingua) {
  const voci = await getCollection("insight", (e) => e.data.lingua === lingua);
  voci.sort((a, b) => a.data.ordine - b.data.ordine);
  return voci.map((e, i) => ({
    ...e.data,
    slug: e.id.split("/").pop(),
    indice: i + 1,
    numero: String(i + 1).padStart(2, "0"),
    voce: e,
  }));
}
