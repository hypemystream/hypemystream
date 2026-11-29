import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    include: ["src/**/*.test.{ts,tsx}"],
    // vitest v3 exits non-zero on empty suites; keep this so early-scaffold PRs pass CI.
    passWithNoTests: true,
  },
});
