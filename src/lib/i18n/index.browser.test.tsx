import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  history.replaceState(null, "", location.pathname);
});

it("starts and switches even when the browser blocks storage", async () => {
  const blocked = () => {
    throw new DOMException("blocked", "SecurityError");
  };
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(blocked);
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(blocked);
  vi.spyOn(navigator, "languages", "get").mockReturnValue(["fr-FR"]);

  // A fresh URL runs the module again, now against blocked storage.
  // @ts-expect-error -- TypeScript does not resolve query URLs.
  const { chooseLanguage } = (await import("./index?blocked")) as typeof import("./index");
  expect(document.documentElement.lang).toBe("fr");

  chooseLanguage("es");
  expect(document.documentElement.lang).toBe("es");
});

it("opens in a link's language without saving it, and a menu pick updates the link", async () => {
  history.replaceState(null, "", "?lang=de&x=1#top");
  localStorage.setItem("language", "fr");
  const entries = history.length;

  // @ts-expect-error -- TypeScript does not resolve query URLs.
  const { chooseLanguage } = (await import("./index?link")) as typeof import("./index");
  expect(document.documentElement.lang).toBe("de");
  expect(localStorage.getItem("language")).toBe("fr");

  chooseLanguage("es");
  expect(new URLSearchParams(location.search).get("lang")).toBe("es");
  expect(new URLSearchParams(location.search).get("x")).toBe("1");
  expect(location.hash).toBe("#top");
  expect(history.length).toBe(entries);
  expect(localStorage.getItem("language")).toBe("es");
});
