import { FIXED_ZONES, type TextZoneId } from "@/lib/standards/types";

export type { TextZoneId };

export const FIELDS = [...FIXED_ZONES, "body"] as const satisfies readonly TextZoneId[];

export const FIELD_LABELS: Record<TextZoneId | "letterhead", string> = {
  letterhead: "Briefkopf",
  returnAddress: "Rücksendeangabe",
  address: "Anschrift",
  infoBlock: "Informationsblock",
  subject: "Betreff",
  body: "Text",
};
