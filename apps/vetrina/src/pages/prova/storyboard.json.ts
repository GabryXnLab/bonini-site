// File della scena di prova, da packages/skene/prova (unica fonte).
import testo from "skene/prova/storyboard.json?raw";

export const GET = () => new Response(testo, { headers: { "content-type": "application/json" } });
