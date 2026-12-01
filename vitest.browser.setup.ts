/// <reference types="vite/client" />
// The app's real stylesheet: Editor layout and Guides depend on its classes.
import "./src/index.css";
import "@testing-library/jest-dom/vitest";
// Components tested without App still need their labels.
import "./src/lib/i18n";
import { letterFonts } from "./src/lib/fonts";

// The Editor must measure with Inter, the font the PDF embeds, not a fallback still on screen.
for (const { name, weight, data } of await letterFonts()) {
  document.fonts.add(
    await new FontFace(name, data as BufferSource, { weight: String(weight) }).load(),
  );
}
