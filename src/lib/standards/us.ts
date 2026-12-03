import type { LetterStandard } from "./types";

const INCH = 25.4;

// No US standard fixes a letter's layout; USPS fixes the #10 window envelope (DMM P021, Pub 25):
// window 1⅛″ × 4¾″, 1″ from the left and ⅝″ from the bottom of a 4⅛″ envelope. Folded in thirds
// and resting on the envelope floor, the page shows 48.6–77.2 mm through it; the address zone
// keeps the ⅛″ clearance Pub 25 asks for. Derived, not published: check with a real envelope.
const windowTop = 48.6 + INCH / 8;
const subjectTop = 84.7;
const bodyTop = subjectTop + 12.7;
const bottom = INCH;

export const US_10_WINDOW: LetterStandard = {
  id: "us-10-window",
  label: "US #10 Window",
  pageSize: "Letter",
  margins: { top: INCH / 2, bottom },
  lineHeight: 12,
  letterhead: { x: INCH, y: INCH / 2, width: 6.5 * INCH, height: windowTop - INCH / 2 - 3 },
  zones: {
    returnAddress: { x: INCH, y: windowTop, width: 3.5 * INCH, height: 4.5, fontSize: 8 },
    address: { x: INCH, y: windowTop + 4.5, width: 3.5 * INCH, height: 17.5, fontSize: 11 },
    infoBlock: { x: 5.5 * INCH, y: windowTop, width: 2 * INCH, height: 22, fontSize: 11 },
    subject: { x: INCH, y: subjectTop, width: 6.5 * INCH, height: 8.46, fontSize: 11 },
    body: { x: INCH, y: bodyTop, width: 6.5 * INCH, height: 279 - bottom - bodyTop, fontSize: 11 },
  },
  // US letters carry no printed fold or hole marks.
  marks: [],
  pageWord: "Page",
};
