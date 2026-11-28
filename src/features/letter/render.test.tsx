import { vi } from "vitest";

const googleFonts = vi.hoisted(() => vi.fn());
vi.mock("@takumi-rs/helpers", () => ({ googleFonts }));

import { beforeEach, describe, expect, it } from "vitest";
import { DIN_5008_B } from "@/lib/standards/din5008";
import { renderLetterToBytes } from "./render";
import type { LetterDocument } from "./types";

const PNG_1X1 =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

const doc: LetterDocument = {
  standardId: DIN_5008_B.id,
  standard: DIN_5008_B,
  content: {
    returnAddress: "",
    address: "a",
    infoBlock: "",
    date: "",
    subject: "",
    body: "d",
    logo: null,
  },
  fileName: "x",
};

describe("renderLetterToBytes", () => {
  beforeEach(() => {
    googleFonts.mockReset().mockResolvedValue([]);
  });

  it("renders a pdf with a logo", async () => {
    const bytes = await renderLetterToBytes({ ...doc, content: { ...doc.content, logo: PNG_1X1 } });
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe("%PDF-");
  });

  it("fetches the fonts once and retries after a failed fetch", async () => {
    vi.resetModules();
    const { renderLetterToBytes: fresh } = await import("./render");
    googleFonts.mockRejectedValueOnce(new Error("offline"));

    await expect(fresh(doc)).rejects.toThrow("offline");
    await fresh(doc);
    await fresh(doc);

    expect(googleFonts).toHaveBeenCalledTimes(2);
  });
});
