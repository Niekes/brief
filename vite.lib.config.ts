import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Builds the npm package (src/lib/brief) on its own; the app build stays in vite.config.ts.
export default defineConfig({
  plugins: [react()],
  publicDir: false,
  build: {
    outDir: "dist-lib",
    lib: { entry: "src/lib/brief/index.tsx", formats: ["es"], fileName: "index" },
    rolldownOptions: { external: [/^react($|\/)/, "takumi-pdf"] },
  },
});
