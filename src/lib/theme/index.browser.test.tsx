import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

/** Fakes an OS that prefers dark or light; import the module afresh after this. */
function os(prefersDark: boolean) {
  const media = new EventTarget() as MediaQueryList;
  Object.defineProperty(media, "matches", { get: () => prefersDark });
  vi.spyOn(window, "matchMedia").mockReturnValue(media);
  return {
    osChanges: (dark: boolean) => {
      prefersDark = dark;
      media.dispatchEvent(new Event("change"));
    },
  };
}

const isDark = () => document.documentElement.classList.contains("dark");

it("follows the OS under System, also when the OS switches", async () => {
  const { osChanges } = os(true);
  // A fresh URL runs the module again, now against the fake OS.
  // @ts-expect-error -- TypeScript does not resolve query URLs.
  const theme = (await import("./index?system")) as typeof import("./index");
  expect(theme.savedTheme()).toBe("system");
  expect(isDark()).toBe(true);
  osChanges(false);
  expect(isDark()).toBe(false);

  theme.chooseTheme("dark");
  osChanges(false);
  expect(isDark()).toBe(true);
});

it("switches even when the browser blocks storage", async () => {
  const blocked = () => {
    throw new DOMException("blocked", "SecurityError");
  };
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(blocked);
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(blocked);
  os(false);
  // @ts-expect-error -- TypeScript does not resolve query URLs.
  const theme = (await import("./index?blocked")) as typeof import("./index");
  expect(theme.savedTheme()).toBe("system");

  theme.chooseTheme("dark");
  expect(isDark()).toBe(true);
});
