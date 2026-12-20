import { defineConfig, type Plugin } from "vite";
import { profile } from "./src/data";
import { blocks } from "./src/render";
import { headTags, robots, sitemap } from "./src/seo";

/** Fills index.html with the content from data.ts and writes robots.txt and sitemap.xml */
function prerender(): Plugin {
  return {
    name: "prerender-profile",
    transformIndexHtml(html) {
      const b = blocks(profile);
      return html
        .replace("<!--@head-->", headTags(profile))
        .replace(/<!--@(\w+)-->/g, (m, key: string) => {
          if (!(key in b)) throw new Error(`Unknown placeholder ${m}`);
          return b[key];
        });
    },
    generateBundle() {
      this.emitFile({ type: "asset", fileName: "robots.txt", source: robots(profile) });
      this.emitFile({ type: "asset", fileName: "sitemap.xml", source: sitemap(profile) });
    },
  };
}

export default defineConfig({ plugins: [prerender()] });
