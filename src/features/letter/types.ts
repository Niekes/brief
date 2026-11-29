import type { LetterStandard, TextZoneId } from "@/lib/standards/types";

/** One text per Field, plus the Letter date and an optional logo as a data URL. */
export type LetterContent = Record<TextZoneId, string> & {
  date: string;
  logo: string | null;
};

/** A piece of a line set in one style. */
export interface Run {
  text: string;
  fontSize: number; // pt
  bold: boolean;
}

/** One line as the Editor laid it out: the top-left corner of its line box, in mm on its page. */
export interface Line {
  x: number;
  y: number;
  runs: Run[];
}

/** Every line of the letter, one array per page (docs/adr/0003). */
export type LetterLayout = Line[][];

/** A font file the writer supplied for the whole letter. */
export interface LetterFont {
  name: string;
  data: ArrayBuffer;
}

export interface LetterDocument {
  standard: LetterStandard;
  layout: LetterLayout;
  logo: string | null;
  font: LetterFont | null;
  fileName: string;
}
