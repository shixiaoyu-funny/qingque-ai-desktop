import { defineConfig } from "vite";
import tailwind from "@tailwindcss/vite";
import fs from "node:fs";
import path from "node:path";
export default defineConfig({
  base: "./",
  plugins: [
    tailwind(),
    {
      name: "offline-character",
      generateBundle() {
        const root = path.resolve("public/qingque");
        const rig = JSON.parse(
          fs.readFileSync(path.join(root, "rig.json"), "utf8"),
        );
        for (const p of rig.parts) {
          const filename = path.basename(p.src);
          if (!/^\d+\.png$/.test(filename))
            throw Error("Unexpected asset " + filename);
          p.src =
            "data:image/png;base64," +
            fs
              .readFileSync(path.join(root, "parts", filename))
              .toString("base64");
        }
        this.emitFile({
          type: "asset",
          fileName: "character.js",
          source: "window.qingqueRig=" + JSON.stringify(rig) + ";",
        });
      },
      transformIndexHtml: {
        order: "post",
        handler(html) {
          return html
            .replace('type="module" crossorigin', "defer")
            .replace(/ crossorigin/g, "");
        },
      },
    },
  ],
  esbuild: { jsx: "automatic" },
  build: {
    modulePreload: false,
    chunkSizeWarningLimit: 1200,
    rollupOptions: { output: { format: "iife", inlineDynamicImports: true } },
  },
});
