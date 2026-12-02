import { useState } from "react";
import { useTranslation } from "react-i18next";
import { LanguagesIcon } from "lucide-react";
import { AppSelect } from "@/components/app-select";
import { AppThemeSwitcher } from "@/components/app-theme-switcher";
import { chooseLanguage, LANGUAGES } from "@/lib/i18n";
import { chooseTheme, savedTheme } from "@/lib/theme";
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
        <AppThemeSwitcher
          value={theme}
          onValueChange={(value) => {
            chooseTheme(value);
            setTheme(value);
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
