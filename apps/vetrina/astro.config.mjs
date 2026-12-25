import { defineConfig } from "astro/config";
import mdx from "@astrojs/mdx";

// SKENE_BANCO=0 toglie l'API di banco dal bundle (CONTRATTI §2); acceso finché la vetrina è in anteprima.
const banco = process.env.SKENE_BANCO !== "0";

export default defineConfig({
  site: "https://bonini.metisnet.dev",
  trailingSlash: "always",
  devToolbar: { enabled: false },
  integrations: [mdx()],
  build: { inlineStylesheets: "always" },
  vite: {
    define: { __SKENE_BANCO__: JSON.stringify(banco) },
    // three in un chunk suo, caricato dopo l'LCP: il verificatore lo esclude dal JS iniziale per nome (budget.json)
    build: {
      chunkSizeWarningLimit: 600, // three r187 minificato è ~540 KB
      rolldownOptions: { output: { codeSplitting: { groups: [{ name: "three", test: /node_modules[\\/]three[\\/]/ }] } } },
    },
  },
});
