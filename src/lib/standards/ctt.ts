import type { LetterStandard, Zone } from "./types";

// Portugal's letter standard, NP 5:1992, has left IPQ's catalogue, so this is derived from CTT's
// Manual de Endereçamento (2014) and a common DL envelope: 110 × 220 mm, window 45 × 100 mm, 20 mm
// from the right and bottom edges (CTT asks ≥ 15 mm right and bottom, ≥ 40 mm top). Folded in equal
// thirds, the page has 10 mm of play across and 11 mm down, so the window always shows x 100–190,
// y 45–79 and can show REACH. CTT wants only the recipient's address in the window, anything else
// ≥ 20 mm from it (p. 16): no Return address, and every other zone stays out of REACH.
// Derived, not published: check with a real envelope.
const REACH: Zone = { x: 90, y: 34, width: 110, height: 56 };

const subjectTop = REACH.y + REACH.height + 8.46;
const bodyTop = subjectTop + 12.7;
const bottom = 20;

export const CTT_DL_WINDOW: LetterStandard = {
  id: "ctt-dl-window",
  label: "CTT DL Window",
  pageSize: "A4",
  margins: { top: 10, bottom },
  lineHeight: 12,
  letterhead: { x: 125, y: 10, width: 65, height: REACH.y - 12 },
  zones: {
    address: { x: 100, y: 45, width: 90, height: 34, fontSize: 11 },
    infoBlock: { x: 25, y: 45, width: REACH.x - 25, height: 34, fontSize: 11 },
    subject: { x: 25, y: subjectTop, width: 165, height: 8.46, fontSize: 11 },
    body: { x: 25, y: bodyTop, width: 165, height: 297 - bottom - bodyTop, fontSize: 11 },
  },
  // Equal thirds for the DL envelope, and the hole mark.
  marks: [
    { x: 5, y: 99, length: 5 },
    { x: 5, y: 148.5, length: 8 },
    { x: 5, y: 198, length: 5 },
  ],
  pageWord: "Página",
};
