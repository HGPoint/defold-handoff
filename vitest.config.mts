import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

function resolveSourcePath(path: string): string {
  const url = new URL(path, import.meta.url);
  return fileURLToPath(url);
}

export default defineConfig({
  test: {
    environment: "jsdom",
    coverage: {
      reporter: ["text", "json", "html"],
    },
  },
  resolve: {
    alias: {
      "config": resolveSourcePath("./src/config"),
      "components": resolveSourcePath("./src/components"),
      "handoff": resolveSourcePath("./src/handoff"),
      "state": resolveSourcePath("./src/state"),
      "utilities": resolveSourcePath("./src/utilities"),
    },
  },
});
