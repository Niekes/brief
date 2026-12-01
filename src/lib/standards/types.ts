export type PageSize = "A4" | "Letter";

export interface PageDimensions {
  width: number; // mm
  height: number; // mm
}

export const PAGE_SIZES: Record<PageSize, PageDimensions> = {
  A4: { width: 210, height: 297 },
  Letter: { width: 216, height: 279 },
};

/** A rectangle in mm, measured from the page's top-left corner. */
export interface Zone {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface TextZone extends Zone {
  fontSize: number; // pt
}

/** Zones with a fixed size on page 1; text that does not fit them overflows. */
export const FIXED_ZONES = ["returnAddress", "address", "infoBlock", "subject"] as const;

export type TextZoneId = (typeof FIXED_ZONES)[number] | "body";

/** A short horizontal line in the page margin, e.g. a fold or hole mark. */
export interface Mark {
  x: number;
  y: number;
  length: number;
}

export interface LetterStandard {
  id: string;
  label: string;
  pageSize: PageSize;
  /** Top and bottom margin of every page. Page-1 zones must start at or below `top`. */
  margins: { top: number; bottom: number };
  lineHeight: number; // pt, the distance between two baselines

  letterhead: Zone;
  /** `body` marks where the body starts on page 1; it continues onto later pages. */
  zones: Record<TextZoneId, TextZone>;
  marks: Mark[];
}

/** CSS pixels per millimetre: CSS fixes 96 px to the inch. */
export const PX_PER_MM = 96 / 25.4;

export function pageDimensions(standard: LetterStandard): PageDimensions {
  return PAGE_SIZES[standard.pageSize];
}
