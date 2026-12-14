import path from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: {
    // Makes the "@/..." import shortcut work in tests, like it does in the app.
    alias: { "@": path.resolve(fileURLToPath(new URL(".", import.meta.url))) },
  },
  test: {
    environment: "jsdom", // a fake browser for component tests
    setupFiles: ["./vitest.setup.ts"],
    css: false,
  },
});