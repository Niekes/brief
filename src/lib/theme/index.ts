export type Theme = "light" | "dark" | "system";

const KEY = "theme";
const dark = matchMedia("(prefers-color-scheme: dark)");

// Storage can throw (blocked site data); the app must still start and switch.
export function savedTheme(): Theme {
  try {
    const theme = localStorage.getItem(KEY);
    return theme === "light" || theme === "dark" ? theme : "system";
  } catch {
    return "system";
  }
}

function applyTheme(theme: Theme) {
  const on = theme === "dark" || (theme === "system" && dark.matches);
  document.documentElement.classList.toggle("dark", on);
}

/** Switches the app's colour theme and remembers the writer's choice. */
export function chooseTheme(theme: Theme) {
  applyTheme(theme);
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // Not remembered; the choice still applies until reload.
  }
}

dark.addEventListener("change", () => applyTheme(savedTheme()));
applyTheme(savedTheme());
