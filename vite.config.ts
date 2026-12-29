import { defineConfig, Plugin } from "vite";
import { resolve } from "path";
import { readFileSync, writeFileSync } from "fs";
import react from "@vitejs/plugin-react";

const base = process.env.BASE_PATH ?? "/";

// Prefix the manifest's root-relative paths so the extension also works when
// hosted from a subfolder, such as a GitHub Pages project site.
function manifestBase(): Plugin {
  let outDir = "dist";
  return {
    name: "manifest-base",
    apply: "build",
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const file = resolve(outDir, "manifest.json");
      const manifest = JSON.parse(readFileSync(file, "utf8"));
      for (const key of ["icon", "background_url"]) {
        const value = manifest[key];
        if (typeof value === "string" && value.startsWith("/")) {
          manifest[key] = base + value.slice(1);
        }
      }
      writeFileSync(file, JSON.stringify(manifest, null, 2) + "\n");
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig({
  base,
  plugins: [react(), manifestBase()],
  build: {
    assetsInlineLimit: 0,
    rollupOptions: {
      input: {
        menu: resolve(__dirname, "menu.html"),
        wallMenu: resolve(__dirname, "wall-menu.html"),
        uvtt: resolve(__dirname, "uvtt.html"),
        senses: resolve(__dirname, "senses.html"),
        background: resolve(__dirname, "background.html"),
      },
    },
  },
});
