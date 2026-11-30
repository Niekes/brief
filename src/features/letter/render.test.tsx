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
  fileName: "x",
};

describe("renderLetterToBytes", () => {
  it("renders a pdf with a logo", async () => {
    const bytes = await renderLetterToBytes({ ...doc, logo: PNG_1X1 });
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe("%PDF-");
  });

  it("sets the letter in a supplied Letter font", async () => {
    const file = await readFile(
      "node_modules/pdfjs-dist/standard_fonts/LiberationSans-Regular.ttf",
    );
    const font = { name: "Liberation", data: new Uint8Array(file).buffer };
    const bytes = await renderLetterToBytes({ ...doc, font });
    expect(new TextDecoder("latin1").decode(bytes)).toContain("LiberationSans");
  });
});
