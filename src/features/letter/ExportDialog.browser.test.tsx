import { render, screen } from "@testing-library/react";
import type { BuiltInFont } from "@/lib/fonts";
import { userEvent } from "vitest/browser";
import { describe, expect, it, vi } from "vitest";
import { DIN_5008_B } from "@/lib/standards/din5008";
import { ExportDialog } from "./ExportDialog";
import type { LetterDocument } from "./types";

const doc = (pages: number): LetterDocument => ({
  standard: DIN_5008_B,
  layout: Array.from({ length: pages }, () => [
    { x: 25, y: 100, runs: [{ text: "Hallo", fontSize: 11, bold: false }] },
  ]),
  logo: null,
  font: null,
  pageNumber: null,
});

describe("ExportDialog", () => {
  it("shows the first page of the PDF it will save, and how many pages it has", async () => {
    render(
      <ExportDialog
        doc={doc(2)}
        onClose={() => {}}
        overflow={[]}
        fileName="brief"
        onFileNameChange={() => {}}
      />,
    );
    await screen.findByRole("dialog");
    expect(document.querySelector("[aria-busy=true]")).not.toBeNull();
    // The PDF engine loads on first use (#17), so the first page can take longer than the default 1 s.
    const thumbnail = await screen.findByRole(
      "img",
      { name: "The first page of the letter" },
      { timeout: 5000 },
    );
    // A4 at one pixel per pt: a thumbnail needs no more, unlike the Preview's full-size pages.
    expect(thumbnail.querySelector("canvas")!.width).toBe(595);
    expect(thumbnail.closest("[aria-busy=true]")).toBeNull();
    expect(screen.getByText(/^2 pages · \d+ KB$/)).toBeInTheDocument();
  });

  it("stops waiting for the first page when the PDF cannot be made", async () => {
    // No Built-in font has this name, so the PDF cannot be made.
    const font = { name: "Kaputt" as BuiltInFont };
    render(
      <ExportDialog
        doc={{ ...doc(1), font }}
        onClose={() => {}}
        overflow={[]}
        fileName="brief"
        onFileNameChange={() => {}}
      />,
    );
    expect(await screen.findByRole("alert", {}, { timeout: 5000 })).toMatchTextContent(/Error/);
    expect(document.querySelector("[aria-busy=true]")).toBeNull();
  });

  it("saves the whole PDF even after pdf.js drew the thumbnail from it", async () => {
    const saved = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:url");
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    render(
      <ExportDialog
        doc={doc(1)}
        onClose={() => {}}
        overflow={[]}
        fileName="brief"
        onFileNameChange={() => {}}
      />,
    );
    await screen.findByRole("img", { name: "The first page of the letter" }, { timeout: 5000 });
    await userEvent.click(screen.getByRole("button", { name: "Export PDF" }));
    const blob = saved.mock.lastCall![0] as Blob;
    expect(new TextDecoder().decode((await blob.arrayBuffer()).slice(0, 5))).toBe("%PDF-");
    vi.restoreAllMocks();
  });

  it("closes on Escape", async () => {
    const onClose = vi.fn();
    render(
      <ExportDialog
        doc={doc(1)}
        onClose={onClose}
        overflow={[]}
        fileName="brief"
        onFileNameChange={() => {}}
      />,
    );
    await screen.findByRole("dialog");
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalled();
  });
});
