import { describe, expect, it } from "vitest";
import { US_10_WINDOW } from "./us";

describe("US #10 Window", () => {
  it("keeps the address inside the window the folded page shows (48.6–77.2 mm)", () => {
    const { returnAddress, address } = US_10_WINDOW.zones;
    expect(returnAddress!.y).toBeGreaterThanOrEqual(48.6);
    expect(address.y + address.height).toBeLessThanOrEqual(77.2);
  });
  it("keeps every page-1 zone below the top margin", () => {
    for (const zone of [US_10_WINDOW.letterhead, ...Object.values(US_10_WINDOW.zones)]) {
      expect(zone.y).toBeGreaterThanOrEqual(US_10_WINDOW.margins.top);
    }
  });
});
