import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

// Mirror apps/desktop/vitest.config.ts: resolve @hms/game-manifest from SOURCE (dist/ is a gitignored
// build artifact that can go stale), and reset mock implementations between tests exactly like the
// desktop "main" project these tests were moved from.
export default defineConfig({
  resolve: {
    alias: {
      "@hms/game-manifest": resolve(__dirname, "../game-manifest/src/index.ts"),
    },
  },
  test: {
    globals: true,
    environment: "node",
    resetMocks: true,
    include: ["src/**/*.test.ts"],
  },
});
