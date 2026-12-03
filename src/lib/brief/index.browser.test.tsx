import { describe, expect, it } from "vitest";
import { getDocument } from "pdfjs-dist";
// Sets pdf.js up with its worker, as the app does.
import "../pdf/preview";
import { listStandards, renderLetter } from "./index";

const PT_TO_MM = 25.4 / 72;
const TOLERANCE = 0.5; // mm

const fields = {
  returnAddress: "Muster GmbH · Hauptstr. 1 · 12345 Berlin",
  address: "Herr Max Muster",
  infoBlock: "Ihr Zeichen: ab",
  subject: "Angebot",
  body: "Sehr geehrter Herr Muster,",
} as const;

describe.each(listStandards().map((s) => [s.label, s] as const))(
  "%s in the browser",
  (_l, standard) => {
    it("puts every field inside its zone, without the network", async () => {
      const pdf = await getDocument({ data: await renderLetter({ ...fields, standard }) }).promise;
      const page = await pdf.getPage(1);
      const items = (await page.getTextContent()).items.flatMap((i) => ("str" in i ? [i] : []));
      for (const [id, text] of Object.entries(fields) as [keyof typeof fields, string][]) {
        const zone = standard.zones[id];
        const item = items.find((i) => i.str === text);
        // A Standard without the Zone prints nothing of the Field (CTT DL Window: Return address).
        if (!zone) {
          expect(item, text).toBeUndefined();
          continue;
        }
        expect(item, text).toBeDefined();
        const [, , , , x, y] = item!.transform as number[];
        const baseline = (page.view[3]! - y!) * PT_TO_MM;
        expect(Math.abs(x! * PT_TO_MM - zone.x), text).toBeLessThan(TOLERANCE);
        expect(baseline, text).toBeGreaterThan(zone.y);
        expect(baseline, text).toBeLessThan(zone.y + zone.height + TOLERANCE);
      }
    });
  },
);
