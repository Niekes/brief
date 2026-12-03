import type { PageSize } from "./page";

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

export type FixedZoneId = (typeof FIXED_ZONES)[number];
export type TextZoneId = FixedZoneId | "body";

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
  /**
   * `body` marks where the body starts on page 1; it continues onto later pages. A Standard
   * without a Return address (CTT DL Window) leaves `returnAddress` out.
   */
  zones: Omit<Record<TextZoneId, TextZone>, "returnAddress"> & { returnAddress?: TextZone };
  marks: Mark[];
  /** The word before the Page number, such as "Seite" in "Seite 2". Left out, it is "Page". */
  pageWord?: string;
}
