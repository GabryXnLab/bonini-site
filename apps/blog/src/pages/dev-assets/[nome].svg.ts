import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const ASSET_DEV = {
  "example-pipeline": fileURLToPath(new URL("../../assets/example-pipeline.svg", import.meta.url)),
};

export function getStaticPaths() {
  if (!import.meta.env.DEV) return [];
  return Object.keys(ASSET_DEV).map((nome) => ({ params: { nome } }));
}

export const GET = ({ params }) => {
  const percorso = ASSET_DEV[params.nome];
  if (!percorso) return new Response("Not found", { status: 404 });
  return new Response(readFileSync(percorso, "utf8"), {
    headers: { "content-type": "image/svg+xml; charset=utf-8" },
  });
};
