import { describe, expect, it } from "vitest";
import { CTT_110X230_TWO_WINDOWS, CTT_DL_WINDOW } from "./ctt";
import type { Zone } from "./types";

// What the window can show wherever the page sits in the envelope: x 90–200, y 34–90.
const REACH: Zone = { x: 90, y: 34, width: 110, height: 56 };

const overlaps = (a: Zone, b: Zone) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
const inside = (a: Zone, b: Zone) =>
  a.x >= b.x && a.y >= b.y && a.x + a.width <= b.x + b.width && a.y + a.height <= b.y + b.height;

// Text keeps this far from every window edge, so a glyph never touches one; it also covers
// measuring an envelope with a ruler.
const PADDING = 0.5;
/** The rectangle shrunk by PADDING on every side. */
const padded = (z: Zone): Zone => ({
  x: z.x + PADDING,
  y: z.y + PADDING,
  width: z.width - 2 * PADDING,
  height: z.height - 2 * PADDING,
});

describe("CTT DL Window", () => {
  const { address, infoBlock, subject, body } = CTT_DL_WINDOW.zones;

  it("keeps the Address 0.5 mm inside what the window always shows (x 100–190, y 45–79)", () => {
    expect(inside(address, padded({ x: 100, y: 45, width: 90, height: 34 }))).toBe(true);
  });
  it("holds 7 lines in the padded Address and 8 in the Info block, which needs no padding", () => {
    // Lines 12 pt apart.
    const lines = (zone: Zone) => Math.floor(zone.height / ((12 * 25.4) / 72));
    expect(lines(address)).toBe(7);
    expect(lines(infoBlock)).toBe(8);
    expect(infoBlock.y).toBe(address.y);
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

// The writer's envelope, 230 × 109 mm, measured from its top-left corner. A4 folded in thirds is
// 210 × 99 mm, so the page can slide 20 mm across and 10 mm down behind the windows.
const PLAY = { x: 20, y: 10 };
const SENDER_WINDOW: Zone = { x: 18, y: 19, width: 84, height: 35 };
const RECIPIENT_WINDOW: Zone = { x: 100, y: 56, width: 100, height: 35 };

/** The part of the page a window shows wherever the page sits. */
const alwaysShown = (w: Zone): Zone => ({
  ...w,
  width: w.width - PLAY.x,
  height: w.height - PLAY.y,
});
/** The part of the page a window shows wherever the page sits, at least once. */
const reach = (w: Zone): Zone => ({
  x: w.x - PLAY.x,
  y: w.y - PLAY.y,
  width: w.width + PLAY.x,
  height: w.height + PLAY.y,
});
/** The shortest distance between two rectangles. */
const gap = (a: Zone, b: Zone) =>
  Math.hypot(
    Math.max(0, b.x - (a.x + a.width), a.x - (b.x + b.width)),
    Math.max(0, b.y - (a.y + a.height), a.y - (b.y + b.height)),
  );

describe("CTT 110×230 Two Windows", () => {
  const standard = CTT_110X230_TWO_WINDOWS;
  const { returnAddress, address, infoBlock, subject, body } = standard.zones;

  it("keeps the Return address 0.5 mm inside what the sender window always shows", () => {
    expect(inside(returnAddress!, padded(alwaysShown(SENDER_WINDOW)))).toBe(true);
  });
  it("keeps the Address 0.5 mm inside what the recipient window always shows", () => {
    expect(inside(address, padded(alwaysShown(RECIPIENT_WINDOW)))).toBe(true);
  });
  it("keeps every other zone out of what either window can ever show", () => {
    for (const zone of [standard.letterhead, infoBlock, subject, body]) {
      expect(overlaps(zone, reach(SENDER_WINDOW))).toBe(false);
      expect(overlaps(zone, reach(RECIPIENT_WINDOW))).toBe(false);
      expect(zone.y).toBeGreaterThanOrEqual(standard.margins.top);
    }
  });
  it("keeps the Return address at least 20 mm from the Address, as CTT asks", () => {
    expect(gap(returnAddress!, address)).toBeGreaterThanOrEqual(20);
  });
});
