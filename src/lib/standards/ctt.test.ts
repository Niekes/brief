import { describe, expect, it } from "vitest";
import { CTT_DL_WINDOW } from "./ctt";
import type { Zone } from "./types";

// What the window can show wherever the page sits in the envelope: x 90–200, y 34–90.
const REACH: Zone = { x: 90, y: 34, width: 110, height: 56 };

const overlaps = (a: Zone, b: Zone) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

describe("CTT DL Window", () => {
  const { address, infoBlock, subject, body } = CTT_DL_WINDOW.zones;

  it("keeps the Address inside what the window always shows (x 100–190, y 45–79)", () => {
    expect(address.x).toBeGreaterThanOrEqual(100);
    expect(address.x + address.width).toBeLessThanOrEqual(190);
    expect(address.y).toBeGreaterThanOrEqual(45);
    expect(address.y + address.height).toBeLessThanOrEqual(79);
  });
  it("has no Return address, because CTT wants only the recipient's address in the window", () => {
    expect(CTT_DL_WINDOW.zones.returnAddress).toBeUndefined();
  });
  it("keeps every other zone out of what the window can ever show", () => {
    for (const zone of [CTT_DL_WINDOW.letterhead, infoBlock, subject, body]) {
      expect(overlaps(zone, REACH)).toBe(false);
      expect(zone.y).toBeGreaterThanOrEqual(CTT_DL_WINDOW.margins.top);
    }
  });
});
