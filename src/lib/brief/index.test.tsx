import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { listStandards, OverflowError, renderLetter, type Letter } from "./index";

const PT_TO_MM = 25.4 / 72;
const TOLERANCE = 0.5; // mm
const PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

/** Every text item with its page and its left edge and baseline in mm. */
async function textItems(bytes: Uint8Array) {
  const task = getDocument({ data: bytes });
  const pdf = await task.promise;
  const items: { text: string; page: number; left: number; baseline: number; size: number }[] = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const page = await pdf.getPage(n);
    for (const item of (await page.getTextContent()).items) {
      if (!("str" in item) || !item.str.trim()) continue;
      const [, , , d, x, y] = item.transform as number[];
      items.push({
        text: item.str,
        page: n,
        left: x! * PT_TO_MM,
        baseline: (page.view[3]! - y!) * PT_TO_MM,
        size: d!, // pt
      });
    }
  }
  await task.destroy();
  return items;
}

const letter: Omit<Letter, "standard"> = {
  returnAddress: "Muster GmbH · Hauptstr. 1 · 12345 Berlin",
  address: "Herr Max Muster\nBeispielweg 2\n54321 Köln",
  infoBlock: "Ihr Zeichen: ab",
  date: "30.11.2026",
  subject: "Angebot",
  body: "Sehr geehrter Herr Muster,",
};

describe.each(listStandards().map((s) => [s.label, s] as const))("%s", (_label, standard) => {
  it("puts every field inside its zone", async () => {
    const items = await textItems(await renderLetter({ ...letter, standard: standard.id }));
    const expected = [
      ["returnAddress", "Muster GmbH · Hauptstr. 1 · 12345 Berlin"],
      ["address", "54321 Köln"],
      ["infoBlock", "30.11.2026"],
      ["subject", "Angebot"],
      ["body", "Sehr geehrter Herr Muster,"],
    ] as const;
    for (const [id, text] of expected) {
      const zone = standard.zones[id];
      const found = items.find((i) => i.text === text);
      // A Standard without the Zone prints nothing of the Field (CTT DL Window: Return address).
      if (!zone) {
        expect(found, text).toBeUndefined();
        continue;
      }
      expect(found, text).toBeDefined();
      expect(found!.page).toBe(1);
      expect(Math.abs(found!.left - zone.x), text).toBeLessThan(TOLERANCE);
      expect(found!.baseline, text).toBeGreaterThan(zone.y);
      expect(found!.baseline, text).toBeLessThan(zone.y + zone.height + TOLERANCE);
    }
  });
});

describe("renderLetter", () => {
  it("sets the Info block heading at the Return address's size and the rest at the Info block's", async () => {
    const [standard] = listStandards();
    const items = await textItems(
      await renderLetter({
        ...letter,
        standard: standard!,
        infoBlock: "Muster GmbH\nIhr Zeichen: ab",
      }),
    );
    const size = (text: string) => Math.round(items.find((i) => i.text === text)!.size);

    expect(size("Muster GmbH")).toBe(standard!.zones.returnAddress!.fontSize);
    expect(size("Ihr Zeichen: ab")).toBe(standard!.zones.infoBlock.fontSize);
    expect(size("30.11.2026")).toBe(standard!.zones.infoBlock.fontSize);
  });

  it("flows a long body onto later pages, starting at the top margin", async () => {
    const [standard] = listStandards();
    const body = Array.from({ length: 120 }, (_, i) => `Zeile ${i + 1}`).join("\n");
    const items = await textItems(await renderLetter({ standard: standard!, body }));

    const last = items.find((i) => i.text === "Zeile 120")!;
    expect(last.page).toBeGreaterThan(1);
    const firstOnPage2 = items.filter((i) => i.page === 2)[0]!;
    expect(firstOnPage2.baseline).toBeGreaterThan(standard!.margins.top);
    expect(firstOnPage2.baseline).toBeLessThan(standard!.margins.top + 6);
  });

  it("throws an OverflowError naming every field that does not fit", async () => {
    const tooLong = Array.from({ length: 20 }, () => "Zeile").join("\n");
    const error = await renderLetter({
      standard: "din-5008-b",
      address: tooLong,
      subject: tooLong,
    }).then(
      () => null,
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(OverflowError);
    expect((error as OverflowError).fields).toEqual(["address", "subject"]);
  });

  it("renders an empty letter as one A4 page", async () => {
    const task = getDocument({ data: await renderLetter({ standard: "din-5008-b" }) });
    const pdf = await task.promise;
    const page = await pdf.getPage(1);
    expect(pdf.numPages).toBe(1);
    expect(page.view[2]! * PT_TO_MM).toBeCloseTo(210, 0);
    await task.destroy();
  });

  it("rejects an unknown standard and a text that is not a string", async () => {
    await expect(renderLetter({ standard: "nope" })).rejects.toThrow("Unknown standard");
    await expect(
      renderLetter({ standard: "din-5008-b", body: 42 as unknown as string }),
    ).rejects.toThrow(TypeError);
  });

  it("takes a logo as a data URL or as bytes", async () => {
    const bytes = Uint8Array.from(atob(PNG_BASE64), (c) => c.charCodeAt(0));
    for (const logo of [`data:image/png;base64,${PNG_BASE64}`, bytes]) {
      const pdf = await renderLetter({ standard: "din-5008-b", logo });
      expect(new TextDecoder().decode(pdf.slice(0, 5))).toBe("%PDF-");
    }
  });

  it("sets the letter in a supplied font, as bytes or as an ArrayBuffer", async () => {
    const file = await readFile(
      "node_modules/pdfjs-dist/standard_fonts/LiberationSans-Regular.ttf",
    );
    for (const font of [new Uint8Array(file), new Uint8Array(file).buffer]) {
      const pdf = await renderLetter({ standard: "din-5008-b", body: "Hallo", font });
      expect(new TextDecoder("latin1").decode(pdf)).toContain("LiberationSans");
    }
  });

  it("sets the letter in a Built-in font by its name", async () => {
    for (const font of ["Inter", "Roboto", "Fraunces"] as const) {
      const pdf = await renderLetter({ standard: "din-5008-b", body: "Hallo", font });
      expect(new TextDecoder("latin1").decode(pdf)).toContain(font);
    }
  });

  it("refuses a font name it does not ship", async () => {
    // @ts-expect-error: callers without types can still pass any string.
    await expect(renderLetter({ standard: "din-5008-b", font: "Comic" })).rejects.toThrow(
      /Unknown font "Comic"/,
    );
  });
});
