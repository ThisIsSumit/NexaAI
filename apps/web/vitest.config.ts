import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  oxc: { jsx: { runtime: "automatic" } },
  resolve: {
    alias: {
      "@/components": fileURLToPath(new URL("./components", import.meta.url)),
      "@/lib/retrieval": fileURLToPath(new URL("./lib/retrieval", import.meta.url)),
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
});
