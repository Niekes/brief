/** The family a supplied Letter font is registered under, in the Editor and in the PDF alike. */
export const LETTER_FONT_FAMILY = "Letter font";

/** Both sides fall back to Inter for characters the Letter font lacks. */
export const fontStack = (hasLetterFont: boolean): string =>
  hasLetterFont ? `"${LETTER_FONT_FAMILY}", Inter` : "Inter";
