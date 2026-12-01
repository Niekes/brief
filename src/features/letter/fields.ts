import { FIXED_ZONES, type TextZoneId } from "@/lib/standards/types";

export type { TextZoneId };

export const FIELDS = [...FIXED_ZONES, "body"] as const satisfies readonly TextZoneId[];
