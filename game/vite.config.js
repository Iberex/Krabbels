import { defineConfig } from "vite";

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        spel: "index.html",
        wereld: "wereld.html",
      },
    },
  },
});
