import regular from "./Inter-Regular.ttf?inline";
import bold from "./Inter-Bold.ttf?inline";

/** The family a supplied Letter font is registered under, in the Editor and in the PDF alike. */
export const LETTER_FONT_FAMILY = "Letter font";

/** Both sides fall back to Inter for characters the Letter font lacks. */
export const fontStack = (hasLetterFont: boolean): string =>
  hasLetterFont ? `"${LETTER_FONT_FAMILY}", Inter` : "Inter";

// atob exists in Node and every browser, so the bundled bytes need no fetch.
const decode = (dataUrl: string) =>
  Uint8Array.from(atob(dataUrl.slice(dataUrl.indexOf(",") + 1)), (c) => c.charCodeAt(0));

/** Inter ships inside the package, so a PDF never needs the network. */
export const INTER = [
  { name: "Inter", weight: 400, data: decode(regular) },
  { name: "Inter", weight: 700, data: decode(bold) },
];

/** Sets the Editor in the very bytes the PDF embeds, so the app ships Inter once (docs/adr/0003). */
export function addInterToDocument(): void {
  for (const { name, weight, data } of INTER) {
    document.fonts.add(new FontFace(name, data, { weight: String(weight) }));
  }
}
