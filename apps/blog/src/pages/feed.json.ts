import { getCollection } from "astro:content";
import { costruisciJsonFeed } from "../lib/feeds.mjs";

export const GET = async () => {
  const voci = await getCollection("posts");
  const feed = costruisciJsonFeed(voci);
  return new Response(JSON.stringify(feed, null, 2) + "\n", {
    headers: { "content-type": "application/feed+json; charset=utf-8" },
  });
};
