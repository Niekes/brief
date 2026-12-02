import { useTranslation } from "react-i18next";
import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react";
import type { Theme } from "@/lib/theme";

const THEMES = [
  { value: "system", icon: MonitorIcon, label: "themeSystem" },
  { value: "light", icon: SunIcon, label: "themeLight" },
  { value: "dark", icon: MoonIcon, label: "themeDark" },
] as const;

export interface AppThemeSwitcherProps {
  value: Theme;
  onValueChange: (theme: Theme) => void;
}

/** Kibo UI's theme switcher: one icon button per theme and a pill that slides to the chosen one. */
export function AppThemeSwitcher({ value, onValueChange }: AppThemeSwitcherProps) {
  const { t } = useTranslation();
  const chosen = THEMES.findIndex((theme) => theme.value === value);
  return (
    <fieldset
      aria-label={t("theme")}
      className="relative isolate flex h-8 rounded-full bg-background p-1 ring-1 ring-border"
    >
      <span
        aria-hidden
        className="absolute top-1 left-1 -z-10 size-6 rounded-full bg-secondary outline-hidden transition-transform duration-300 ease-out motion-reduce:transition-none"
        style={{ transform: `translateX(${chosen * 100}%)` }}
      />
      {THEMES.map(({ value: theme, icon: Icon, label }) => (
        <button
          key={theme}
          type="button"
          aria-label={t(label)}
          title={t(label)}
          aria-pressed={theme === value}
          onClick={() => onValueChange(theme)}
          className="grid size-6 place-items-center rounded-full text-muted-foreground hover:text-foreground focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:text-foreground"
        >
          <Icon className="size-4" />
        </button>
      ))}
    </fieldset>
  );
}
