import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { de } from "./de";
import { en, type Dictionary } from "./en";
import { es } from "./es";
import { fr } from "./fr";
import { nl } from "./nl";
import { pickLanguage, type Language } from "./pick-language";
import { pt } from "./pt";

declare module "i18next" {
  interface CustomTypeOptions {
    resources: { translation: typeof en };
  }
}

const dictionaries: Record<Language, Dictionary> = { en, de, fr, es, pt, nl };

/** Each Interface language in its own name. */
export const LANGUAGES: { value: Language; label: string }[] = [
  { value: "en", label: "English" },
  { value: "de", label: "Deutsch" },
  { value: "fr", label: "Français" },
  { value: "es", label: "Español" },
  { value: "pt", label: "Português" },
  { value: "nl", label: "Nederlands" },
];

const KEY = "language";
const PARAM = "lang";

// Storage can throw (blocked site data); the app must still start and switch.
const saved = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};

/** Switches the Interface language, remembers the writer's choice and puts it in the URL. */
export function chooseLanguage(language: string) {
  void i18n.changeLanguage(language);
  const url = new URL(location.href);
  url.searchParams.set(PARAM, language);
  history.replaceState(history.state, "", url);
  try {
    localStorage.setItem(KEY, language);
  } catch {
    // Not remembered; the choice still applies until reload.
  }
}

i18n.on("languageChanged", (language) => {
  document.documentElement.lang = language;
});

void i18n.use(initReactI18next).init({
  resources: Object.fromEntries(
    Object.entries(dictionaries).map(([code, translation]) => [code, { translation }]),
  ),
  // A link's language is not saved: it must not replace the visitor's own choice.
  lng: pickLanguage(new URLSearchParams(location.search).get(PARAM), saved(), navigator.languages),
  fallbackLng: "en",
  keySeparator: false,
  interpolation: { escapeValue: false }, // React escapes already.
  initAsync: false,
});
