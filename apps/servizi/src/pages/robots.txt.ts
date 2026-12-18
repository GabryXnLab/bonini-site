import { SITO } from "../seo.mjs";

export const GET = () =>
  new Response(`User-agent: *\nAllow: /\n\nSitemap: ${SITO}/sitemap-index.xml\n`, {
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
