/// <reference types="vite/client" />
// The app's real stylesheet: Editor layout and Guides depend on its classes.
import "./src/index.css";
import "@testing-library/jest-dom/vitest";
// Components tested without App still need their labels.
import "./src/lib/i18n";
