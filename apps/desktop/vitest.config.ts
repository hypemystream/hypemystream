import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// Mirror electron.vite.config.ts: resolve @hms/game-manifest from SOURCE, not the package's
// dist/ entry point. dist/ is a gitignored build artifact that goes stale silently (tsc neither
// rebuilds on manifest edits nor removes retired manifests), which made tests assert against a
// registry that no longer matched the app.
const aliases = {
  "@shared": resolve(__dirname, "src/shared"),
  "@hms/game-manifest": resolve(__dirname, "../../packages/game-manifest/src/index.ts"),
  "@hms/feature-flags": resolve(__dirname, "../../packages/feature-flags/src/index.ts"),
  "@hms/domain-events": resolve(__dirname, "../../packages/domain-events/src/index.ts"),
};

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: aliases,
  },
  test: {
    globals: true,
    passWithNoTests: true,
    resetMocks: true,
    projects: [
      {
        resolve: { alias: aliases },
        plugins: [react()],
        test: {
          name: "renderer",
          environment: "jsdom",
          include: ["src/renderer/**/*.test.{ts,tsx}"],
          setupFiles: ["src/renderer/src/test/setup.ts"],
        },
      },
      {
        resolve: { alias: aliases },
        test: {
          name: "main",
          environment: "node",
          include: ["src/main/**/*.test.{ts,tsx}"],
        },
      },
      {
        resolve: { alias: aliases },
        test: {
          name: "shared",
          environment: "node",
          include: ["src/shared/**/*.test.{ts,tsx}"],
        },
      },
    ],
  },
});
