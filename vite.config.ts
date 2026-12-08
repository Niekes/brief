import path from "path";
import { defineConfig } from "vite-plus";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

// aicn's files as its registry ships them (@aicn/use-speech-to-text and @aicn/speech-wave), so a
// reinstall shows only brief's own edits.
const AICN = [
  "src/lib/speech/use-speech-to-text.ts",
  "src/lib/speech/speech-to-text.worker.ts",
  "src/lib/speech/speech-wave.tsx",
];

export default defineConfig({
  plugins: [
    react(),
    // Offline app; src/features/shell/useUpdate.ts registers it and applies Updates (docs/adr/0006).
    VitePWA({
      registerType: "prompt",
      injectRegister: false,
      pwaAssets: { image: "public/favicon.svg" },
      manifest: {
        name: "brief",
        short_name: "brief",
        description: "Business letters as PDFs that follow a letter standard.",
        theme_color: "#f8f7f2",
        background_color: "#f8f7f2",
      },
      workbox: {
        // Everything, the PDF engine and every Built-in font included, so all of it works offline.
        globPatterns: ["**/*.{js,mjs,css,html,svg,png,ico,woff2,wasm}"],
        // The speech engine's WebAssembly (15–30 MB) is cached on the first Dictation instead (docs/adr/0007).
        globIgnores: ["og.png", "**/ort-wasm-*.wasm"],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: /\/ort-wasm-[^/]*\.wasm$/,
            handler: "CacheFirst",
            // One file only: an update of the engine replaces its 25 MB instead of adding to it.
            options: { cacheName: "speech-engine", expiration: { maxEntries: 1 } },
          },
        ],
        clientsClaim: true,
      },
    }),
  ],
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "./src") } },
  server: { port: 3000 },
  // Found only once the speech worker starts; listed so Vite does not reload the page then.
  optimizeDeps: { include: ["onnxruntime-web", "parakeet.js"] },
  fmt: { ignorePatterns: ["src/components/ui/**", ...AICN, ".github/badges/**"] },
  lint: {
    plugins: ["oxc", "typescript", "unicorn", "react", "import", "jsx-a11y"],
    categories: { correctness: "error" },
    options: {
      denyWarnings: true,
      reportUnusedDisableDirectives: "error",
      typeAware: true,
      typeCheck: true,
    },
    ignorePatterns: ["src/components/ui/**", ...AICN],
    rules: {
      "no-var": "error",
      "prefer-const": "error",
      "typescript/no-explicit-any": "error",
      "typescript/no-floating-promises": "error",
      "react/rules-of-hooks": "error",
      "react/exhaustive-deps": "error",
      // Form controls only via the app-* components (docs/adr/0001).
      "react/forbid-elements": [
        "error",
        {
          forbid: ["button", "input", "select", "textarea", "label"].map((element) => ({
            element,
            message: "Use an App* component from src/components/app-*.tsx.",
          })),
        },
      ],
    },
    overrides: [{ files: ["src/components/app-*.tsx"], rules: { "react/forbid-elements": "off" } }],
  },
});
