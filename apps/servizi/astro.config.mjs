import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://servizi.metisnet.dev",
  trailingSlash: "always",
  build: {
    inlineStylesheets: "always",
  },
});
