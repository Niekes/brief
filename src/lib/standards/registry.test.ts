import { describe, expect, it } from "vitest";
import { defaultStandard, getStandard, listStandards } from "./registry";

describe("standards registry", () => {
  it("lists DIN 5008 Form B and Form A", () => {
    expect(listStandards().map((s) => s.id)).toEqual(["din-5008-b", "din-5008-a"]);
  });
  it("returns Form B by default", () => {
    expect(defaultStandard().id).toBe("din-5008-b");
  });
  it("getStandard throws for unknown id", () => {
    expect(() => getStandard("nope")).toThrow();
  });
  it("getStandard returns the matching standard", () => {
    expect(getStandard("din-5008-a").label).toBe("DIN 5008 Form A");
  });
});
