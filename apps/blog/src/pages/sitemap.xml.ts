import { getCollection } from "astro:content";
import { SITO } from "../lib/sito.mjs";
import {
  filtraArticoli,
  formattaDataIso,
  raccogliTag,
  slugArticolo,
  urlArticolo,
  urlAssoluto,
  urlTag,
} from "../lib/posts.mjs";

function escapeXml(valore) {
  return String(valore)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

export const GET = async () => {
  const voci = await getCollection("posts");
  const pubblicati = filtraArticoli(voci, { includiBozze: false });
  const tag = raccogliTag(pubblicati);

  const url = [
    { loc: urlAssoluto("/", SITO) },
    { loc: urlAssoluto("/feeds/", SITO) },
    ...pubblicati.map((v) => ({
      loc: urlAssoluto(urlArticolo(slugArticolo(v)), SITO),
      lastmod: formattaDataIso(v.data.aggiornata ?? v.data.data),
    })),
    ...tag.map(({ tag: t }) => ({
      loc: urlAssoluto(urlTag(t), SITO),
    })),
  ];

  const nodi = url
    .map(
      (u) =>
        `<url><loc>${escapeXml(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ""}</url>`,
    )
    .join("");

  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${nodi}</urlset>\n`,
    { headers: { "content-type": "application/xml; charset=utf-8" } },
  );
};
