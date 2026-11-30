import { describe, expect, it } from "vitest";
import { pickLanguage } from "./pick-language";

describe("pickLanguage", () => {
  it("keeps the writer's saved choice", () => {
    expect(pickLanguage("fr", ["de-DE"])).toBe("fr");
  });

  it("takes the first supported browser language on a first visit", () => {
    expect(pickLanguage(null, ["it-IT", "pt-BR", "de"])).toBe("pt");
  });

  it("falls back to English", () => {
    expect(pickLanguage(null, ["it-IT"])).toBe("en");
    expect(pickLanguage("xx", [])).toBe("en");
  });
});
