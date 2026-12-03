import type { LetterStandard } from "./types";

// DIN 5008:2020. Form A and Form B share every zone except that Form A sits
// 18 mm higher (address field at 27 mm instead of 45 mm).
function din5008(form: "A" | "B", addressTop: number): LetterStandard {
  const shift = addressTop - 45;
  const subjectTop = addressTop + 53.46;
  const bodyTop = subjectTop + 12.7;
  const bottom = 20;
  return {
    id: `din-5008-${form.toLowerCase()}`,
    label: `DIN 5008 Form ${form}`,
    pageSize: "A4",
    margins: { top: 10, bottom },
    lineHeight: 12, // 4.23 mm; subject (2 lines) and the gap before the body (3 lines) use it
    letterhead: { x: 125, y: 10, width: 65, height: addressTop - 12 },
    zones: {
      returnAddress: { x: 25, y: addressTop, width: 80, height: 5, fontSize: 8 },
      address: { x: 25, y: addressTop + 5, width: 80, height: 40, fontSize: 11 },
      infoBlock: { x: 125, y: addressTop + 5, width: 75, height: 40, fontSize: 11 },
      subject: { x: 25, y: subjectTop, width: 165, height: 8.46, fontSize: 11 },
      body: { x: 25, y: bodyTop, width: 165, height: 297 - bottom - bodyTop, fontSize: 11 },
    },
    marks: [
      { x: 5, y: 105 + shift, length: 5 },
      { x: 5, y: 148.5, length: 8 },
      { x: 5, y: 210 + shift, length: 5 },
    ],
    pageWord: "Seite",
  };
}

export const DIN_5008_A = din5008("A", 27);
export const DIN_5008_B = din5008("B", 45);
