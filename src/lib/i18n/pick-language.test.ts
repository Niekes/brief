import { describe, expect, it } from "vitest";
import { pickLanguage } from "./pick-language";

describe("pickLanguage", () => {
  it("takes the language a link names over the saved choice", () => {
    expect(pickLanguage("de", "fr", ["pt-BR"])).toBe("de");
  });

  it("tolerates capitals and a region in the link's language", () => {
    expect(pickLanguage("DE-at", null, [])).toBe("de");
  });

  it("ignores an unsupported or empty link language", () => {
    expect(pickLanguage("xx", "fr", [])).toBe("fr");
    expect(pickLanguage("", null, ["es"])).toBe("es");
  });

  it("keeps the writer's saved choice", () => {
    expect(pickLanguage(null, "fr", ["de-DE"])).toBe("fr");
  });

  it("takes the first supported browser language on a first visit", () => {
    expect(pickLanguage(null, null, ["it-IT", "pt-BR", "de"])).toBe("pt");
    expect(pickLanguage(null, null, ["nl-BE"])).toBe("nl");
  });

  it("falls back to English", () => {
    expect(pickLanguage(null, null, ["it-IT"])).toBe("en");
    expect(pickLanguage(null, "xx", [])).toBe("en");
  });
});
