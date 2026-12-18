import { SITO } from "../seo.mjs";

// Indirizzo già noto ai motori (era quello del sito dei servizi): resta, e rimanda alla mappa vera.
export const GET = () =>
  new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><sitemap><loc>${SITO}/sitemap.xml</loc></sitemap></sitemapindex>\n`,
    { headers: { "content-type": "application/xml; charset=utf-8" } },
  );
