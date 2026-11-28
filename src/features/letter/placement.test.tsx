import { vi } from "vitest";

// No network in tests: the renderer falls back to its bundled fonts.
vi.mock("@takumi-rs/helpers", () => ({ googleFonts: vi.fn().mockResolvedValue([]) }));

import { describe, expect, it } from "vitest";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { listStandards } from "@/lib/standards/registry";
import { FIXED_ZONES, type LetterStandard, type TextZoneId } from "@/lib/standards/types";
import { findOverflows, renderLetterToBytes } from "./render";
import type { LetterContent, LetterDocument } from "./types";

const PT_TO_MM = 25.4 / 72;
const TOLERANCE = 0.5; // mm

interface Item {
  text: string;
  page: number;
  left: number;
  top: number;
  right: number;
  bottom: number;
}

async function textItems(bytes: Uint8Array): Promise<Item[]> {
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
        right: (x! + item.width) * PT_TO_MM,
        top: (pageHeight - baseline! - item.height) * PT_TO_MM,
        bottom: (pageHeight - baseline!) * PT_TO_MM,
      });
    }
  }
  await task.destroy();
  return items;
}

const content = (overrides: Partial<LetterContent> = {}): LetterContent => ({
  returnAddress: "RA Firma, Weg 1, 12345 Ort",
  address: "AD Herr Max Muster\nAD Musterstr. 5\nAD 12345 Musterstadt",
  infoBlock: "IB Ihr Zeichen: xy",
  date: "IB 28.11.2026",
  subject: "SU Angebot",
  body: "BO Sehr geehrter Herr Muster,\nBO vielen Dank.",
  logo: null,
  ...overrides,
});

const letter = (standard: LetterStandard, c = content()): LetterDocument => ({
  standardId: standard.id,
  standard,
  content: c,
  fileName: "x",
});

const PREFIX: Record<TextZoneId, string> = {
  returnAddress: "RA",
  address: "AD",
  infoBlock: "IB",
  subject: "SU",
  body: "BO",
};

describe.each(listStandards().map((s) => [s.label, s] as const))("%s", (_label, standard) => {
  it("puts every field inside its zone", async () => {
    const items = await textItems(await renderLetterToBytes(letter(standard)));

    for (const [id, prefix] of Object.entries(PREFIX) as Array<[TextZoneId, string]>) {
      const zone = standard.zones[id];
      const found = items.filter((i) => i.text.startsWith(prefix));
      expect(found.length, id).toBeGreaterThan(0);
      for (const item of found) {
        expect(item.page, id).toBe(1);
        expect(item.left, `${id} left`).toBeGreaterThanOrEqual(zone.x - TOLERANCE);
        expect(item.right, `${id} right`).toBeLessThanOrEqual(zone.x + zone.width + TOLERANCE);
        expect(item.top, `${id} top`).toBeGreaterThanOrEqual(zone.y - TOLERANCE);
        expect(item.bottom, `${id} bottom`).toBeLessThanOrEqual(zone.y + zone.height + TOLERANCE);
      }
    }
  });

  it("lets a long body continue at the top margin of page 2", async () => {
    const body = Array.from({ length: 80 }, (_, i) => `BO line ${i}`).join("\n");
    const items = await textItems(await renderLetterToBytes(letter(standard, content({ body }))));

    const page2 = items.filter((i) => i.page === 2);
    expect(page2.length).toBeGreaterThan(0);
    expect(page2.every((i) => i.text.startsWith("BO"))).toBe(true);
    expect(Math.min(...page2.map((i) => i.top))).toBeGreaterThanOrEqual(
      standard.margins.top - TOLERANCE,
    );
  });

  it("reports no overflow for a normal letter", async () => {
    await expect(findOverflows(letter(standard))).resolves.toEqual([]);
  });

  it("wraps a long word instead of running past the zone's right edge", async () => {
    const word = "x".repeat(120);
    const doc = letter(standard, content({ address: `AD${word}`, body: `BO${word}` }));
    const items = await textItems(await renderLetterToBytes(doc));

    for (const id of ["address", "body"] as const) {
      const zone = standard.zones[id];
      // Every line that starts inside the zone, including the wrapped "xxx…" lines.
      const lines = items.filter(
        (i) => Math.abs(i.left - zone.x) < TOLERANCE && i.top >= zone.y - TOLERANCE,
      );
      expect(lines.length, id).toBeGreaterThan(1);
      for (const line of lines.filter((i) => i.top <= zone.y + zone.height)) {
        expect(line.right, `${id} right`).toBeLessThanOrEqual(zone.x + zone.width + TOLERANCE);
      }
    }
  });

  it("fits a full 9-line address", async () => {
    const address = Array.from({ length: 9 }, (_, i) => `AD line ${i}`).join("\n");
    await expect(findOverflows(letter(standard, content({ address })))).resolves.toEqual([]);
  });

  it("reports every fixed zone that gets too much text", async () => {
    const long = Array.from({ length: 20 }, () => "zu viel").join("\n");
    const overflowing = content(Object.fromEntries(FIXED_ZONES.map((id) => [id, long])));

    await expect(findOverflows(letter(standard, overflowing))).resolves.toEqual([...FIXED_ZONES]);
  });
});
