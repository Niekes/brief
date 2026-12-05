import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { BuiltInFont } from "@/lib/fonts";
import { DIN_5008_B } from "@/lib/standards/din5008";
import { Preview } from "./Preview";
import type { LetterDocument, Line } from "./types";

const line = (y: number): Line => ({
  x: 25,
  y,
  runs: [{ text: "Hallo", fontSize: 11, bold: false }],
});
const doc = (pages: number): LetterDocument => ({
  standard: DIN_5008_B,
  layout: Array.from({ length: pages }, () => [line(100)]),
  logo: null,
  font: null,
  pageNumber: null,
});

const A4 = { width: 210, height: 297 };
// A CSS inch is 96 px.
const A4_WIDTH = (A4.width / 25.4) * 96;
const pages = () => screen.getAllByTestId("preview-page");
// Pages that hold their drawing; the reveal's own canvases sit beside them, not inside.
const drawn = () =>
  screen.queryAllByTestId("preview-page").filter((p) => p.firstChild instanceof HTMLCanvasElement);

describe("Preview", () => {
  it("holds a blank page for every page while it draws them, at the Page size", async () => {
    const { container } = render(<Preview doc={doc(2)} page={A4} />);
    expect(screen.getByRole("status")).toHaveTextContent("Generating preview…");
    expect(pages()).toHaveLength(2);
    for (const page of pages()) {
      expect(page.closest("[aria-busy=true]")).not.toBeNull();
      expect(page.getBoundingClientRect().width).toBeCloseTo(A4_WIDTH, 1);
      // White paper under a soft sheen.
      expect(page.getAnimations()).not.toHaveLength(0);
    }
    // The sheen lies on the paper alone, nothing over it.
    const sheened = [...container.querySelectorAll("*")].filter((el) => el.getAnimations().length);
    expect(sheened).toEqual(pages());
    // No glyphs run over the paper while it waits, not even a few frames on.
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    expect(container.querySelector("canvas")).toBeNull();

    // The file's first render also starts the PDF engine, which can take over a second.
    await waitFor(() => expect(drawn()).toHaveLength(2), { timeout: 5000 });
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    // Nothing moves: each drawn page takes its blank page's place, at the same size.
    expect(pages()).toHaveLength(2);
    for (const page of pages()) {
      expect(page.closest("[aria-busy=true]")).toBeNull();
      expect(page.getBoundingClientRect().width).toBeCloseTo(A4_WIDTH, 1);
    }
    // Drawn with at least one pixel per CSS pixel, so the page stays sharp at its full size.
    expect((pages()[0]!.firstChild as HTMLCanvasElement).width).toBeGreaterThanOrEqual(
      Math.floor(A4_WIDTH),
    );
  });

  it("shows why a letter could not be rendered", async () => {
    // No Built-in font has this name, so the render fails.
    const font = { name: "Kaputt" as BuiltInFont };
    render(<Preview doc={{ ...doc(1), font }} page={A4} />);
    expect(await screen.findByText(/Error/)).toBeInTheDocument();
  });

  it("drops a render the writer no longer waits for", async () => {
    const { rerender } = render(<Preview doc={doc(3)} page={A4} />);
    const latest = doc(1);
    rerender(<Preview doc={latest} page={A4} />);

    await waitFor(() => expect(drawn()).toHaveLength(1));
    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(drawn()).toHaveLength(1);
  });

  it("ignores a failed render the writer no longer waits for", async () => {
    const broken = { ...doc(1), font: { name: "Kaputt" as BuiltInFont } };
    const { rerender } = render(<Preview doc={broken} page={A4} />);
    rerender(<Preview doc={doc(1)} page={A4} />);

    await waitFor(() => expect(drawn()).toHaveLength(1));
    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(screen.queryByText(/Error/)).not.toBeInTheDocument();
  });
});
