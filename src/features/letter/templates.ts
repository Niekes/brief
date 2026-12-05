import type { PageNumberFormat } from "@/lib/standards/page-number";
import type { TextZoneId } from "@/lib/standards/types";

/** The parts of a letter a Template holds; applying it sets these and leaves the rest. */
export interface Template {
  fields: Partial<Record<TextZoneId, string>>;
  logo?: string | null;
  standardId?: string;
  pageNumber?: PageNumberFormat | null;
}

/** Every text Field, empty. */
export const EMPTY_FIELDS: Record<TextZoneId, string> = {
  returnAddress: "",
  address: "",
  infoBlock: "",
  subject: "",
  body: "",
};

/** A new letter, applied through the Template flow though it is no Template: every Field and the Logo emptied, no Page number; Standard and Letter font stay. */
export const NEW_LETTER: Template = { fields: EMPTY_FIELDS, logo: null, pageNumber: null };

/** The Built-in Templates, each with its name, Subject and Body in every Interface language. */
export const BUILT_IN_TEMPLATES = ["termination"] as const;
