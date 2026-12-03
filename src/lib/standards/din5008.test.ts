import { describe, expect, it } from "vitest";
import { DIN_5008_A, DIN_5008_B } from "./din5008";

describe("DIN 5008", () => {
  it("puts the Form B address field at 45 mm and fold marks at 105/210 mm", () => {
    expect(DIN_5008_B.zones.returnAddress!.y).toBe(45);
    expect(DIN_5008_B.marks.map((m) => m.y)).toEqual([105, 148.5, 210]);
  });
  it("puts the Form A address field at 27 mm and fold marks at 87/192 mm", () => {
    expect(DIN_5008_A.zones.returnAddress!.y).toBe(27);
    expect(DIN_5008_A.marks.map((m) => m.y)).toEqual([87, 148.5, 192]);
  });
  it("keeps every page-1 zone below the top margin", () => {
    for (const s of [DIN_5008_A, DIN_5008_B]) {
      for (const zone of [s.letterhead, ...Object.values(s.zones)]) {
        expect(zone.y).toBeGreaterThanOrEqual(s.margins.top);
      }
    }
  });
});
