import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { DIN_5008_B } from "@/lib/standards/din5008";
import { renderLetterToBytes } from "./render";
import type { LetterDocument } from "./types";

const PT_TO_MM = 25.4 / 72;
const PNG_1X1 =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

const doc: LetterDocument = {
  standard: DIN_5008_B,
  layout: [[{ x: 25, y: 100, runs: [{ text: "a", fontSize: 11, bold: false }] }]],
  logo: null,
  font: null,
  pageNumber: null,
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

  it("prints the Page number in each page's bottom margin, but not on a one-page letter", async () => {
    const line = (text: string) => ({ x: 25, y: 20, runs: [{ text, fontSize: 11, bold: false }] });
    const numbers = async (layout: LetterDocument["layout"]) => {
      const pdf = await getDocument({
        data: await renderLetterToBytes({
          ...doc,
          layout,
          pageNumber: { format: "word", word: "Seite" },
        }),
      }).promise;
      const found: Array<[string, number]> = [];
      for (let n = 1; n <= pdf.numPages; n++) {
        const page = await pdf.getPage(n);
        for (const item of (await page.getTextContent()).items) {
          if (!("str" in item) || !item.str.startsWith("Seite")) continue;
          const right = (item.transform[4] + item.width) * PT_TO_MM;
          found.push([item.str, Math.round(right)]);
        }
      }
      return found;
    };

    // The Body's right edge: 25 + 165 mm.
    expect(await numbers([[line("eins")], [line("zwei")]])).toEqual([
      ["Seite 1", 190],
      ["Seite 2", 190],
    ]);
    expect(await numbers([[line("eins")]])).toEqual([]);
  });

  it("sets the letter in a Built-in font named by the document", async () => {
    const bytes = await renderLetterToBytes({ ...doc, font: { name: "Roboto" } });
    expect(new TextDecoder("latin1").decode(bytes)).toContain("Roboto");
  });
});
