import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

const PHASER = fileURLToPath(
  new URL("./node_modules/phaser/dist/phaser.esm.min.js", import.meta.url),
);

export default defineConfig({
  resolve: {
    alias: [{ find: /^phaser$/, replacement: PHASER }],
  },
  build: {
    rollupOptions: {
      input: {
        spel: "index.html",
        wereld: "wereld.html",
      },
    },
  },
});
