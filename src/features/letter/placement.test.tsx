import { vi } from "vitest";

// No network in tests: the renderer falls back to its bundled fonts.
vi.mock("@takumi-rs/helpers", () => ({ googleFonts: vi.fn().mockResolvedValue([]) }));

import { describe, expect, it } from "vitest";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { listStandards } from "@/lib/standards/registry";
import { pageDimensions } from "@/lib/standards/types";
import { renderLetterToBytes } from "./render";
import type { LetterLayout, Line } from "./types";

const PT_TO_MM = 25.4 / 72;
const TOLERANCE = 0.5; // mm

interface Item {
  text: string;
  page: number;
  left: number;
  baseline: number;
}

async function textItems(bytes: Uint8Array): Promise<{ pages: number; items: Item[] }> {
  const task = getDocument({ data: bytes });
  const pdf = await task.promise;
  const items: Item[] = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const page = await pdf.getPage(n);
    const pageHeight = page.view[3]!;
    for (const item of (await page.getTextContent()).items) {
      if (!("str" in item) || !item.str.trim()) continue;
      const [, , , , x, baseline] = item.transform as number[];
      items.push({
        text: item.str,
        page: n,
        left: x! * PT_TO_MM,
        baseline: (pageHeight - baseline!) * PT_TO_MM,
      });
    }
  }
  const pages = pdf.numPages;
  await task.destroy();
  return { pages, items };
}

const line = (x: number, y: number, text: string, bold = false): Line => ({
  x,
  y,
  runs: [{ text, fontSize: 11, bold }],
});

describe.each(listStandards().map((s) => [s.label, s] as const))("%s", (_label, standard) => {
  const lineHeight = standard.lineHeight * PT_TO_MM;
  const render = (layout: LetterLayout) =>
    renderLetterToBytes({ standard, layout, logo: null, font: null, fileName: "x" });

  it("draws every line on its page with its baseline inside its line box", async () => {
    const { address, subject, body } = standard.zones;
    const layout: LetterLayout = [
      [
        line(address.x, address.y, "Herr Max Muster"),
        line(subject.x, subject.y, "Angebot", true),
        line(body.x, body.y, "Sehr geehrter Herr Muster,"),
      ],
      [line(body.x, standard.margins.top, "Mit freundlichen Grüßen")],
    ];

    const { pages, items } = await textItems(await render(layout));

    expect(pages).toBe(2);
    layout.forEach((lines, index) => {
      for (const { x, y, runs } of lines) {
        const found = items.find((i) => i.text === runs[0]!.text)!;
        expect(found, runs[0]!.text).toBeDefined();
        expect(found.page).toBe(index + 1);
        expect(Math.abs(found.left - x)).toBeLessThan(TOLERANCE);
        expect(found.baseline).toBeGreaterThan(y);
        expect(found.baseline).toBeLessThan(y + lineHeight);
      }
    });
  });

  it("never wraps a line, even one that runs past the page edge", async () => {
    const { items } = await textItems(await render([[line(120, 100, "wort ".repeat(30))]]));

    expect(items.length).toBeGreaterThan(0);
    expect(new Set(items.map((i) => i.baseline)).size).toBe(1);
  });

  it("renders an empty letter as one page", async () => {
    const { pages, items } = await textItems(await render([]));
    expect(pages).toBe(1);
    expect(items).toEqual([]);
  });

  it("keeps the page size of the standard", async () => {
    const task = getDocument({ data: await render([]) });
    const page = await (await task.promise).getPage(1);
    const { width, height } = pageDimensions(standard);
    expect(page.view[2]! * PT_TO_MM).toBeCloseTo(width, 0);
    expect(page.view[3]! * PT_TO_MM).toBeCloseTo(height, 0);
    await task.destroy();
  });
});
