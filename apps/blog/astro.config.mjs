import { defineConfig } from "astro/config";
import mdx from "@astrojs/mdx";

export default defineConfig({
  site: "https://blog.bonini.metisnet.dev",
  trailingSlash: "always",
  integrations: [mdx()],
  build: {
    inlineStylesheets: "always",
  },
  markdown: {
    shikiConfig: {
      theme: "github-dark-high-contrast",
      wrap: false,
    },
  },
});
