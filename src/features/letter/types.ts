import type { LetterStandard, TextZoneId } from "@/lib/standards/types";

/** One text per Field, plus the Letter date and an optional logo as a data URL. */
export type LetterContent = Record<TextZoneId, string> & {
  date: string;
  logo: string | null;
};

export interface LetterDocument {
  standardId: string;
  standard: LetterStandard;
  content: LetterContent;
  fileName: string;
}
