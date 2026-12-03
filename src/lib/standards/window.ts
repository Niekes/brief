import type { LetterStandard, Mark, Zone } from "./types";

// Standards whose address field sits elsewhere than DIN 5008's. Everything outside the
// address field (margins, Subject and Body spacing, Letterhead column) follows DIN 5008.
// `window` is the address field: a 5 mm Return address strip on top, the Address below it.
// With the window on the right, the Info block takes the left column instead.
function windowStandard(
  id: string,
  label: string,
  window: Zone,
  marks: Mark[],
  pageWord: string,
): LetterStandard {
  const { x, y, width, height } = window;
  const subjectTop = y + height + 8.46;
  const bodyTop = subjectTop + 12.7;
  const bottom = 20;
  const infoX = x > 105 ? 25 : 125;
  return {
    id,
    label,
    pageSize: "A4",
    margins: { top: 10, bottom },
    lineHeight: 12,
    letterhead: { x: 125, y: 10, width: 65, height: y - 12 },
    zones: {
      returnAddress: { x, y, width, height: 5, fontSize: 8 },
      address: { x, y: y + 5, width, height: height - 5, fontSize: 11 },
      infoBlock: { x: infoX, y: y + 5, width: 75, height: height - 5, fontSize: 11 },
      subject: { x: 25, y: subjectTop, width: 165, height: 8.46, fontSize: 11 },
      body: { x: 25, y: bodyTop, width: 165, height: 297 - bottom - bodyTop, fontSize: 11 },
    },
    marks,
    pageWord,
  };
}

// SN 010130 is paywalled: these windows are the always-visible areas Swiss Post's ePost
// format spec gives for a C5 window envelope, folded once. Check with a real envelope.
const C5_HALF_FOLD: Mark[] = [{ x: 5, y: 148.5, length: 8 }];
export const SN_010130_LEFT = windowStandard(
  "sn-010130-left",
  "SN 010130 Window Left",
  { x: 20, y: 47, width: 75, height: 34 },
  C5_HALF_FOLD,
  "Seite",
);
export const SN_010130_RIGHT = windowStandard(
  "sn-010130-right",
  "SN 010130 Window Right",
  { x: 117, y: 47, width: 85, height: 34 },
  C5_HALF_FOLD,
  "Seite",
);

// NEN 1026 is paywalled: numbers from Eijkhout's `brief` LaTeX class (CTAN ntgclass), which
// implements it. Fold ticks sit on the right edge; its code says 108 mm where its docs say 105.
const NEN_MARKS: Mark[] = [
  { x: 200, y: 105, length: 5 },
  { x: 5, y: 148.5, length: 8 },
  { x: 200, y: 155, length: 5 },
];
export const NEN_1026_LEFT = windowStandard(
  "nen-1026-left",
  "NEN 1026 Window Left",
  { x: 33, y: 50, width: 83, height: 40 },
  NEN_MARKS,
  "Pagina",
);
export const NEN_1026_RIGHT = windowStandard(
  "nen-1026-right",
  "NEN 1026 Window Right",
  { x: 109, y: 50, width: 76, height: 40 },
  NEN_MARKS,
  "Pagina",
);
