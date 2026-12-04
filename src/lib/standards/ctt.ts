import type { LetterStandard, Mark, TextZone, Zone } from "./types";

const bottom = 20;

/** The Subject and Body below whatever a window can reach, with DIN 5008's spacing. */
function textBelow(reachBottom: number): { subject: TextZone; body: TextZone } {
  const subjectTop = reachBottom + 8.46;
  const bodyTop = subjectTop + 12.7;
  return {
    subject: { x: 25, y: subjectTop, width: 165, height: 8.46, fontSize: 11 },
    body: { x: 25, y: bodyTop, width: 165, height: 297 - bottom - bodyTop, fontSize: 11 },
  };
}

// Text keeps this far from every window edge, so no glyph ever touches one; it also covers
// measuring an envelope with a ruler.
const PADDING = 0.5;

/** A text Zone PADDING inside what a window always shows. */
const inWindow = ({ x, y, width, height }: Zone, fontSize: number): TextZone => ({
  x: x + PADDING,
  y: y + PADDING,
  width: width - 2 * PADDING,
  height: height - 2 * PADDING,
  fontSize,
});

// Equal thirds for a 110 mm tall envelope, and the hole mark.
const THIRDS: Mark[] = [
  { x: 5, y: 99, length: 5 },
  { x: 5, y: 148.5, length: 8 },
  { x: 5, y: 198, length: 5 },
];

// Portugal's letter standard, NP 5:1992, has left IPQ's catalogue, so this is derived from CTT's
// Manual de Endereçamento (2014) and a common DL envelope: 110 × 220 mm, window 45 × 100 mm, 20 mm
// from the right and bottom edges (CTT asks ≥ 15 mm right and bottom, ≥ 40 mm top). Folded in equal
// thirds, the page has 10 mm of play across and 11 mm down, so the window always shows x 100–190,
// y 45–79 and can show REACH. CTT wants only the recipient's address in the window, anything else
// ≥ 20 mm from it (p. 16): no Return address, and every other zone stays out of REACH.
// Derived, not published: check with a real envelope.
const REACH: Zone = { x: 90, y: 34, width: 110, height: 56 };
const DL_ADDRESS = inWindow({ x: 100, y: 45, width: 90, height: 34 }, 11);

export const CTT_DL_WINDOW: LetterStandard = {
  id: "ctt-dl-window",
  label: "CTT DL Window",
  pageSize: "A4",
  margins: { top: 10, bottom },
  lineHeight: 12,
  letterhead: { x: 125, y: 10, width: 65, height: REACH.y - 12 },
  zones: {
    address: DL_ADDRESS,
    // Level with the Address, so their first lines share a baseline. Outside the window it needs
    // no padding, so it keeps the window's full height: 8 lines to the Address's 7.
    infoBlock: { ...DL_ADDRESS, x: 25, width: REACH.x - 25, height: 34 },
    ...textBelow(REACH.y + REACH.height),
  },
  marks: THIRDS,
};

// Portugal's two-window envelope, 110 × 230 mm (Portaria 884/2007 names it "com duas janelas para
// remetente e destinatário"), measured on a real one: 109 × 230 mm, sender window 84 × 35 mm at
// x 18, y 19, recipient window 100 × 35 mm at x 100, y 56. Folded in equal thirds, the page has
// 20 mm of play across and 10 mm down, so the sender window always shows x 18–82, y 19–44 and the
// recipient window x 100–180, y 56–81; every other zone stays out of what they can ever show,
// x 0–102, y 9–54 and x 80–200, y 46–91. CTT allows a second window but never places it, and wants
// anything else visible ≥ 20 mm from the recipient's address (2018, p. 13): with their padding,
// the two are 23 mm apart. One envelope measured: check with another.
const TWO_WINDOWS_ADDRESS = inWindow({ x: 100, y: 56, width: 80, height: 25 }, 11);

export const CTT_110X230_TWO_WINDOWS: LetterStandard = {
  id: "ctt-110x230-two-windows",
  label: "CTT 110×230 Two Windows",
  pageSize: "A4",
  margins: { top: 10, bottom },
  lineHeight: 12,
  letterhead: { x: 125, y: 10, width: 65, height: 34 },
  zones: {
    returnAddress: inWindow({ x: 18, y: 19, width: 64, height: 25 }, 8),
    address: TWO_WINDOWS_ADDRESS,
    infoBlock: { ...TWO_WINDOWS_ADDRESS, x: 25, width: 55 },
    ...textBelow(91),
  },
  marks: THIRDS,
};
