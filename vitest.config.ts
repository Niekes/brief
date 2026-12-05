import path from "path";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "./src") } },
  // Found only once the speech worker starts; listed so Vite does not reload the page then.
  optimizeDeps: { include: ["onnxruntime-web", "parakeet.js"] },
  test: {
    globals: true,
    coverage: {
      provider: "v8",
      reporter: ["text", "json-summary", "json"],
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["**/*.test.*", "**/*.d.ts", "src/components/ui/**", "src/main.tsx", "src/og.tsx"],
      thresholds: { 100: true },
    },
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          environment: "node",
          include: ["src/**/*.test.{ts,tsx}"],
          exclude: ["src/**/*.browser.test.tsx"],
          setupFiles: ["./vitest.setup.ts"],
        },
      },
      {
        // Real layout: the Editor's line and page breaks only exist in a browser (docs/adr/0003).
        extends: true,
        test: {
          name: "browser",
          include: ["src/**/*.browser.test.tsx"],
          setupFiles: ["./vitest.browser.setup.ts"],
          browser: {
            enabled: true,
            headless: true,
            viewport: { width: 1280, height: 1024 },
            provider: playwright(),
            instances: [{ browser: "chromium" }],
          },
        },
      },
    ],
  },
});
