import { describe, expect, it } from "vitest";
import { defaultStandard, getStandard, listStandards } from "./registry";

describe("standards registry", () => {
  it("lists DIN 5008, SN 010130, NEN 1026, CTT DL Window and US #10 Window", () => {
    expect(listStandards().map((s) => s.id)).toEqual([
      "din-5008-b",
      "din-5008-a",
      "sn-010130-left",
      "sn-010130-right",
      "nen-1026-left",
      "nen-1026-right",
      "ctt-dl-window",
      "us-10-window",
    ]);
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
