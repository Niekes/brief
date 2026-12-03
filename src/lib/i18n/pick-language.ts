const LANGUAGE_CODES = ["en", "de", "fr", "es", "pt", "nl"] as const;
export type Language = (typeof LANGUAGE_CODES)[number];

const isLanguage = (code: string | null): code is Language =>
  LANGUAGE_CODES.includes(code as Language);

/** The link's language, else the saved choice, else the first supported browser language, else English. */
export function pickLanguage(
  link: string | null,
  saved: string | null,
  browser: readonly string[],
): Language {
  return (
    [link, saved, ...browser]
      .map((tag) => (tag ?? "").split("-")[0]!.toLowerCase())
      .find(isLanguage) ?? "en"
  );
}
