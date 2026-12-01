import { describe, expect, it } from "vitest";
import { DIN_5008_B } from "@/lib/standards/din5008";
import { listStandards } from "@/lib/standards/registry";
import { pageDimensions } from "@/lib/standards/types";
import { bodyGaps, lineHeightMm } from "./page-breaks";

describe("bodyGaps", () => {
  it("fits 39 body lines on page 1 of DIN 5008 Form B", () => {
    const [gap] = bodyGaps(DIN_5008_B, 1);
    expect(gap!.start / lineHeightMm(DIN_5008_B)).toBeCloseTo(39);
  });

  it.each(listStandards().map((s) => [s.label, s] as const))(
    "%s: every page ends after its last whole line and the next starts at the top margin",
    (_label, standard) => {
      const { height } = pageDimensions(standard);
      const body = standard.zones.body;
      const line = lineHeightMm(standard);
      const gaps = bodyGaps(standard, 3);

      expect(gaps).toHaveLength(3);
      gaps.forEach(({ start, end }, i) => {
        const pageBottom = i * height + height - standard.margins.bottom - body.y;
        expect(start).toBeLessThanOrEqual(pageBottom + 1e-9);
        expect(start + line).toBeGreaterThan(pageBottom);
        expect(end).toBeCloseTo((i + 1) * height + standard.margins.top - body.y);
      });
    },
  );

  it("returns no gaps for a one-page body", () => {
    expect(bodyGaps(DIN_5008_B, 0)).toEqual([]);
  });
});
