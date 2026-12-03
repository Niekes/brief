import type { CSSProperties } from "react";
import { pageDimensions } from "./page";
import type { LetterStandard, Zone } from "./types";
import { headingSize } from "./zones";

/** How the Page number reads on page 2 of 3: "2/3", "Seite 2" or "2". */
export const PAGE_NUMBER_FORMATS = ["total", "word", "number"] as const;
export type PageNumberFormat = (typeof PAGE_NUMBER_FORMATS)[number];

/**
 * The Page number on `page` of `total` pages, in parts to join: plain numbers, or a renderer's
 * page counters where the total is only known once the pages are laid out. `word` is the one
 * the `word` format prints, such as "Seite".
 */
export function pageNumberParts<T>(
  format: PageNumberFormat,
  word: string,
  page: T,
  total: T,
): Array<string | T> {
  if (format === "total") return [page, "/", total];
  if (format === "word") return [`${word} `, page];
  return [page];
}

/** Where the Page number sits on every page: the bottom margin, under the Body. */
export function pageNumberZone(standard: LetterStandard): Zone {
  const { x, width } = standard.zones.body;
  const { bottom } = standard.margins;
  return { x, y: pageDimensions(standard).height - bottom, width, height: bottom };
}

/** The Page number's box, as big as its Zone: small type, right-aligned and centred. */
export function pageNumberStyle(standard: LetterStandard): CSSProperties {
  const { width, height } = pageNumberZone(standard);
  return {
    width: `${width}mm`,
    height: `${height}mm`,
    display: "flex",
    alignItems: "center",
    justifyContent: "flex-end",
    fontSize: `${headingSize(standard)}pt`,
    lineHeight: `${standard.lineHeight}pt`,
    whiteSpace: "pre",
  };
}
