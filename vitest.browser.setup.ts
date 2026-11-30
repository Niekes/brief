/// <reference types="vite/client" />
// The app's real stylesheet: Editor layout and Guides depend on its classes.
import "./src/index.css";
import "@testing-library/jest-dom/vitest";
// Components tested without App still need their labels.
import "./src/lib/i18n";
import { addInterToDocument } from "./src/lib/fonts/inter";

addInterToDocument();
// The Editor must measure with Inter, the font the PDF embeds, not a fallback still on screen.
await Promise.all(["11pt Inter", "bold 11pt Inter"].map((font) => document.fonts.load(font)));
