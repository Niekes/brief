/** The family a Letter font other than Inter is registered under, in the Editor and in the PDF alike. */
const LETTER_FONT_FAMILY = "Letter font";

/** Both sides fall back to Inter for characters the Letter font lacks. */
export const fontStack = (hasLetterFont: boolean): string =>
  hasLetterFont ? `"${LETTER_FONT_FAMILY}", Inter` : "Inter";

// Menu order: sans-serifs, then serifs. One chunk per file, so only the fonts a letter uses are ever loaded (docs/adr/0005).
// Inlined rather than fetched, so a PDF never needs the network.
const BUILT_IN = {
  Inter: () =>
    Promise.all([import("./Inter-Regular.woff2?inline"), import("./Inter-Bold.woff2?inline")]),
  Roboto: () =>
    Promise.all([import("./Roboto-Regular.woff2?inline"), import("./Roboto-Bold.woff2?inline")]),
  Arimo: () =>
    Promise.all([import("./Arimo-Regular.woff2?inline"), import("./Arimo-Bold.woff2?inline")]),
  Fraunces: () =>
    Promise.all([
      import("./Fraunces-Regular.woff2?inline"),
      import("./Fraunces-Bold.woff2?inline"),
    ]),
  Tinos: () =>
    Promise.all([import("./Tinos-Regular.woff2?inline"), import("./Tinos-Bold.woff2?inline")]),
};

/** A typeface brief ships; Inter is the default. */
export type BuiltInFont = keyof typeof BUILT_IN;
export const BUILT_IN_FONTS = Object.keys(BUILT_IN) as BuiltInFont[];

/** One font file under the family and weight it is registered with. */
export interface FontFile {
  name: string;
  weight?: number;
  data: Uint8Array | ArrayBuffer;
}

// atob exists in Node and every browser, so the inlined bytes need no fetch.
const decode = (dataUrl: string) =>
  Uint8Array.from(atob(dataUrl.slice(dataUrl.indexOf(",") + 1)), (c) => c.charCodeAt(0));

async function builtIn(font: string, family: string): Promise<FontFile[]> {
  if (!Object.hasOwn(BUILT_IN, font)) {
    throw new TypeError(
      `Unknown font "${font}"; use one of ${BUILT_IN_FONTS.join(", ")} or a file's bytes`,
    );
  }
  const [regular, bold] = await BUILT_IN[font as BuiltInFont]();
  return [
    { name: family, weight: 400, data: decode(regular.default) },
    { name: family, weight: 700, data: decode(bold.default) },
  ];
}

/**
 * Every font a letter is set in: Inter, plus the Letter font when it is not Inter. The Editor and
 * the PDF register this same list, so both set the letter in the very same bytes (docs/adr/0003).
 */
export async function letterFonts(
  font: string | Uint8Array | ArrayBuffer = "Inter",
): Promise<FontFile[]> {
  const inter = await builtIn("Inter", "Inter");
  if (font === "Inter") return inter;
  const letter =
    typeof font === "string"
      ? await builtIn(font, LETTER_FONT_FAMILY)
      : [{ name: LETTER_FONT_FAMILY, data: font }];
  return [...inter, ...letter];
}
