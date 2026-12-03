import { describe, expect, it } from "vitest";
import type { Zone } from "./types";
import { NEN_1026_LEFT, NEN_1026_RIGHT, SN_010130_LEFT, SN_010130_RIGHT } from "./window";

// Window areas as the sources give them: [standard, x from, x to, y from, y to] in mm.
const WINDOWS = [
  [SN_010130_LEFT, 20, 95, 47, 81],
  [SN_010130_RIGHT, 117, 202, 47, 81],
  [NEN_1026_LEFT, 33, 116, 50, 90],
  [NEN_1026_RIGHT, 109, 185, 50, 90],
] as const;

const overlaps = (a: Zone, b: Zone) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

for (const [s, left, right, top, bottom] of WINDOWS) {
  describe(s.label, () => {
    it("keeps the Return address and Address inside the window", () => {
      for (const zone of [s.zones.returnAddress!, s.zones.address]) {
        expect(zone.x).toBeGreaterThanOrEqual(left);
        expect(zone.x + zone.width).toBeLessThanOrEqual(right);
        expect(zone.y).toBeGreaterThanOrEqual(top);
        expect(zone.y + zone.height).toBeLessThanOrEqual(bottom);
      }
    });
    it("keeps the Info block and Letterhead clear of the Address, inside the page", () => {
      for (const zone of [s.zones.infoBlock, s.letterhead]) {
        expect(overlaps(zone, s.zones.address)).toBe(false);
        expect(zone.y).toBeGreaterThanOrEqual(s.margins.top);
        expect(zone.x + zone.width).toBeLessThanOrEqual(210);
      }
    });
    it("starts the Subject below the window", () => {
      expect(s.zones.subject.y).toBeGreaterThan(bottom);
    });
  });
}
