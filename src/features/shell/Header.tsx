import { useState } from "react";
import { useTranslation } from "react-i18next";
import { LanguagesIcon, SunMoonIcon } from "lucide-react";
import { AppSelect } from "@/components/app-select";
import { chooseLanguage, LANGUAGES } from "@/lib/i18n";
import { chooseTheme, savedTheme, type Theme } from "@/lib/theme";
import { Wordmark } from "./Wordmark";

/** The app's name and the settings that apply to the whole app, not to the letter. */
export function Header() {
  const { t, i18n } = useTranslation();
  const [theme, setTheme] = useState(savedTheme);
  return (
    <div className="flex h-14 items-center justify-between px-4">
      <h1>
        <Wordmark />
      </h1>
      <div className="flex items-center gap-2">
        <AppSelect
          label={t("theme")}
          icon={<SunMoonIcon />}
          options={[
            { value: "light", label: t("themeLight") },
            { value: "dark", label: t("themeDark") },
            { value: "system", label: t("themeSystem") },
          ]}
          value={theme}
          onValueChange={(value) => {
            chooseTheme(value as Theme);
            setTheme(value as Theme);
          }}
        />
        <AppSelect
          label={t("language")}
          icon={<LanguagesIcon />}
          options={LANGUAGES}
          value={i18n.language}
          onValueChange={chooseLanguage}
        />
      </div>
    </div>
  );
}
