const LANGUAGE_CODES = ["en", "de", "fr", "es", "pt"] as const;
export type Language = (typeof LANGUAGE_CODES)[number];

const isLanguage = (code: string | null): code is Language =>
  LANGUAGE_CODES.includes(code as Language);

/** The saved choice, else the first supported browser language, else English. */
export function pickLanguage(saved: string | null, browser: readonly string[]): Language {
  if (isLanguage(saved)) return saved;
  return browser.map((tag) => tag.split("-")[0]!).find(isLanguage) ?? "en";
}
