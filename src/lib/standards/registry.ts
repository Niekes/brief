import { CTT_110X230_TWO_WINDOWS, CTT_DL_WINDOW } from "./ctt";
import { DIN_5008_A, DIN_5008_B } from "./din5008";
import type { LetterStandard } from "./types";
import { US_10_WINDOW } from "./us";
import { NEN_1026_LEFT, NEN_1026_RIGHT, SN_010130_LEFT, SN_010130_RIGHT } from "./window";

const STANDARDS: ReadonlyArray<LetterStandard> = [
  DIN_5008_B,
  DIN_5008_A,
  SN_010130_LEFT,
  SN_010130_RIGHT,
  NEN_1026_LEFT,
  NEN_1026_RIGHT,
  CTT_DL_WINDOW,
  CTT_110X230_TWO_WINDOWS,
  US_10_WINDOW,
];

export function listStandards(): ReadonlyArray<LetterStandard> {
  return STANDARDS;
}

export function getStandard(id: string): LetterStandard {
  const found = STANDARDS.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown standard: ${id}`);
  return found;
}

const BY_LANGUAGE: Record<string, LetterStandard> = {
  en: US_10_WINDOW,
  nl: NEN_1026_LEFT,
  pt: CTT_110X230_TWO_WINDOWS,
};

/** The Standard a new Draft starts with in this Interface language; Form B where it has none. */
export function standardFor(language: string): LetterStandard {
  return BY_LANGUAGE[language] ?? DIN_5008_B;
}
