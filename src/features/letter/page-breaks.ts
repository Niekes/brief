import { type LetterStandard } from "@/lib/standards/types";
import { pageDimensions } from "@/lib/standards/page";

/** The Body's space at a Page break, in mm from the top of the Body zone on page 1. */
export interface Gap {
  start: number;
  end: number;
}

export const lineHeightMm = (standard: LetterStandard): number => (standard.lineHeight * 25.4) / 72;

/**
 * The first `count` Page breaks of the Body. A page holds as many whole lines as fit above its
 * bottom margin; the next page starts at its top margin.
 */
export function bodyGaps(standard: LetterStandard, count: number): Gap[] {
  const { height } = pageDimensions(standard);
  const { top, bottom } = standard.margins;
  const bodyTop = standard.zones.body.y;
  const line = lineHeightMm(standard);
  // The epsilon keeps a line that ends exactly on the margin from being dropped by float error.
  const fits = (space: number) => Math.floor(space / line + 1e-9) * line;

  const gaps: Gap[] = [];
  let pageStart = 0;
  let space = height - bottom - bodyTop;
  for (let k = 1; k <= count; k++) {
    const end = k * height + top - bodyTop;
    gaps.push({ start: pageStart + fits(space), end });
    pageStart = end;
    space = height - bottom - top;
  }
  return gaps;
}
