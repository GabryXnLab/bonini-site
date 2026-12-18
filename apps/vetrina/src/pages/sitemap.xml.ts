import { AREE, percorsoArea } from "../dati.mjs";
import { caricaInsight } from "../insight.mjs";
import { SITO, linkLingue } from "../seo.mjs";

// Home e cinque aree, più una pagina per ogni insight; /racconto/ e /firma/ restano fuori (lavoro in corso).
const coppie = [
  { en: "/en/", it: "/it/", home: true },
  ...AREE.map((a) => ({ en: percorsoArea("en", a), it: percorsoArea("it", a) })),
  { en: "/en/how-it-is-made/", it: "/it/come-e-fatto/" },
  { en: "/en/now/", it: "/it/ora/" },
  ...(await caricaInsight("en")).map(({ slug: s }) => ({ en: percorsoArea("en", "insight", s), it: percorsoArea("it", "insight", s) })),
];

const voce = (percorso, c) => {
  const alt = linkLingue({ percorsoEn: c.en, percorsoIt: c.it, home: c.home })
    .map((l) => `<xhtml:link rel="alternate" hreflang="${l.hreflang}" href="${l.href}"/>`)
    .join("");
  return `<url><loc>${SITO}${percorso}</loc>${alt}</url>`;
};

export const GET = () =>
  new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">` +
      coppie.flatMap((c) => [voce(c.en, c), voce(c.it, c)]).join("") +
      `</urlset>\n`,
    { headers: { "content-type": "application/xml; charset=utf-8" } },
  );
