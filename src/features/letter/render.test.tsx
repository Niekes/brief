import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { DIN_5008_B } from "@/lib/standards/din5008";
import { renderLetterToBytes } from "./render";
import type { LetterDocument } from "./types";

const PNG_1X1 =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

const doc: LetterDocument = {
  standard: DIN_5008_B,
  layout: [[{ x: 25, y: 100, runs: [{ text: "a", fontSize: 11, bold: false }] }]],
  logo: null,
  font: null,
};

describe("renderLetterToBytes", () => {
  it("renders a pdf with a logo", async () => {
    const bytes = await renderLetterToBytes({ ...doc, logo: PNG_1X1 });
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe("%PDF-");
  });

  it("renders a pdf with an SVG logo", async () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="red"/></svg>`;
    const logo = `data:image/svg+xml;base64,${btoa(svg)}`;
    const bytes = await renderLetterToBytes({ ...doc, logo });
    const plain = await renderLetterToBytes(doc);
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe("%PDF-");
    // The logo adds drawing to the page, so the file grows.
    expect(bytes.length).toBeGreaterThan(plain.length);
  });

  it("sets the letter in a supplied Letter font", async () => {
    const file = await readFile(
      "node_modules/pdfjs-dist/standard_fonts/LiberationSans-Regular.ttf",
    );
    const font = { name: "Liberation", data: new Uint8Array(file).buffer };
    const bytes = await renderLetterToBytes({ ...doc, font });
    expect(new TextDecoder("latin1").decode(bytes)).toContain("LiberationSans");
  });

  it("sets the letter in a Built-in font named by the document", async () => {
    const bytes = await renderLetterToBytes({ ...doc, font: { name: "Roboto" } });
    expect(new TextDecoder("latin1").decode(bytes)).toContain("Roboto");
  });
});
