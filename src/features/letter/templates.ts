import type { PageNumberFormat } from "@/lib/standards/page-number";
import type { TextZoneId } from "@/lib/standards/types";

/** The parts of a letter a Template holds; applying it sets these and leaves the rest. */
export interface Template {
  fields: Partial<Record<TextZoneId, string>>;
  logo?: string | null;
  standardId?: string;
  pageNumber?: PageNumberFormat | null;
}

/** The Built-in Templates, each with its name, Subject and Body in every Interface language. */
export const BUILT_IN_TEMPLATES = ["termination"] as const;
