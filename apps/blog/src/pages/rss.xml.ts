import { getCollection } from "astro:content";
import { costruisciRss } from "../lib/feeds.mjs";

export const GET = async () => {
  const voci = await getCollection("posts");
  const xml = costruisciRss(voci);
  return new Response(xml, {
    headers: { "content-type": "application/rss+xml; charset=utf-8" },
  });
};
