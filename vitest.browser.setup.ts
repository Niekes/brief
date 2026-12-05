/// <reference types="vite/client" />
// The app's real stylesheet: Editor layout and Guides depend on its classes.
import "./src/index.css";
import "@testing-library/jest-dom/vitest";
// Components tested without App still need their labels.
import "./src/lib/i18n";
import { letterFonts } from "./src/lib/fonts";
import { configure } from "@testing-library/react";

// The PDF engine loads on first use (#17), so the first Preview or Export dialog in a busy run can
// take longer than the 1 s default to show its pages.
configure({ asyncUtilTimeout: 5000 });

// The Editor must measure with Inter, the font the PDF embeds, not a fallback still on screen.
for (const { name, weight, data } of await letterFonts()) {
  document.fonts.add(
    await new FontFace(name, data as BufferSource, { weight: String(weight) }).load(),
  );
}
