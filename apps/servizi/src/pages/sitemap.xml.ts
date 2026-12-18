import { ROTTE } from "../lib/dati.mjs";
import { SITO, linkLingue } from "../seo.mjs";

const voci = Object.entries(ROTTE).flatMap(([pagina, coppia]) => {
  const alt = linkLingue(/** @type {"home"|"a-distanza"|"temi"|"moduli"|"privacy"} */ (pagina))
    .map((l) => `<xhtml:link rel="alternate" hreflang="${l.hreflang}" href="${l.href}"/>`)
    .join("");
  return [
    `<url><loc>${SITO}${coppia.it}</loc>${alt}</url>`,
    `<url><loc>${SITO}${coppia.en}</loc>${alt}</url>`,
  ];
});

export const GET = () =>
  new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${voci.join("")}</urlset>\n`,
    { headers: { "content-type": "application/xml; charset=utf-8" } },
  );
