import type { PageNumberFormat } from "@/lib/standards/page-number";
import type { TextZoneId } from "@/lib/standards/types";
import type { LetterFont } from "./types";

/** The parts of a letter a Template holds; applying it sets these and leaves the rest. */
export interface Template {
  fields: Partial<Record<TextZoneId, string>>;
  logo?: string | null;
  standardId?: string;
  pageNumber?: PageNumberFormat | null;
  /** Inter too; one saved before Templates held the Letter font has none. */
  font?: LetterFont["name"] | undefined;
}

/** Every text Field, empty. */
export const EMPTY_FIELDS: Record<TextZoneId, string> = {
  returnAddress: "",
  address: "",
  infoBlock: "",
  subject: "",
  body: "",
};

/** A new Draft, applied like a Template though it is none: every Field and the Logo empty, no Page number; the Letter font stays unless one is given, and the Standard too unless one is given. */
export const NEW_LETTER: Template = { fields: EMPTY_FIELDS, logo: null, pageNumber: null };

/** Whether a letter holds nothing the writer wrote: no Logo and every Field blank. */
export const isEmpty = (letter: Template) =>
  !letter.logo && Object.values(letter.fields).every((text) => !text?.trim());

/** The Built-in Templates, each with its name, Subject and Body in every Interface language. */
export const BUILT_IN_TEMPLATES = ["termination"] as const;
