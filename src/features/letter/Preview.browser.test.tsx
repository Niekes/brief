import { vi } from "vitest";

// No network in tests: the PDF falls back to its bundled font.
vi.mock("@takumi-rs/helpers", () => ({ googleFonts: vi.fn().mockResolvedValue([]) }));

import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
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
  fileName: "x",
});

describe("Preview", () => {
  it("draws every page of the exported letter", async () => {
    render(<Preview doc={doc(2)} />);
    expect(screen.getByText("Vorschau wird generiert…")).toBeInTheDocument();

    await waitFor(() =>
      expect(screen.getByTestId("preview-pages").querySelectorAll("canvas")).toHaveLength(2),
    );
    expect(screen.queryByText("Vorschau wird generiert…")).not.toBeInTheDocument();
    // A4 at scale 1 is 595 × 842 pt.
    expect(screen.getByTestId("preview-pages").querySelector("canvas")!.width).toBe(595);
  });

  it("shows why a letter could not be rendered", async () => {
    const font = { name: "kaputt.ttf", data: new ArrayBuffer(16) };
    render(<Preview doc={{ ...doc(1), font }} />);
    expect(await screen.findByText(/Error/)).toBeInTheDocument();
  });

  it("drops a render the writer no longer waits for", async () => {
    const { rerender } = render(<Preview doc={doc(3)} />);
    const latest = doc(1);
    rerender(<Preview doc={latest} />);

    await waitFor(() =>
      expect(screen.getByTestId("preview-pages").querySelectorAll("canvas")).toHaveLength(1),
    );
    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(screen.getByTestId("preview-pages").querySelectorAll("canvas")).toHaveLength(1);
  });

  it("ignores a failed render the writer no longer waits for", async () => {
    const broken = { ...doc(1), font: { name: "kaputt.ttf", data: new ArrayBuffer(16) } };
    const { rerender } = render(<Preview doc={broken} />);
    rerender(<Preview doc={doc(1)} />);

    await waitFor(() =>
      expect(screen.getByTestId("preview-pages").querySelectorAll("canvas")).toHaveLength(1),
    );
    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(screen.queryByText(/Error/)).not.toBeInTheDocument();
  });
});
