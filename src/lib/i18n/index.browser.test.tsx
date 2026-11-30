import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.restoreAllMocks();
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
