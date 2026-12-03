import { FIXED_ZONES, type FixedZoneId, type LetterStandard, type TextZone } from "./types";

/** The fixed Zones a Standard has, in order, each with its id. */
export const fixedZones = (standard: LetterStandard) =>
  FIXED_ZONES.flatMap((id): Array<[FixedZoneId, TextZone]> => {
    const zone = standard.zones[id];
    return zone ? [[id, zone]] : [];
  });

/** The Info block heading's size: the Return address's, or 8 pt where the Standard has none. */
export const headingSize = (standard: LetterStandard) =>
  standard.zones.returnAddress?.fontSize ?? 8;
