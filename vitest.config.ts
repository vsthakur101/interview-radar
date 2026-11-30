import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Runs before any test file is imported, so src/lib/paths.ts never sees the real project folder.
    setupFiles: ["./src/lib/test-setup.ts"],
  },
});
