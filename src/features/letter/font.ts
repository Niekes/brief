/**
 * The font files a writer may supply. TTF and WOFF2 are tested in the PDF renderer; WOFF 1 is left
 * out because browsers load it but the renderer is unproven with it.
 */
export const LETTER_FONT_FORMATS = [".ttf", ".otf", ".woff2"];
