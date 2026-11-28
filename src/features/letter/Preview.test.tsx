/**
 * @vitest-environment jsdom
 */
import { vi } from "vitest";

vi.mock("@/lib/pdf/preview", () => ({
  renderPdfToCanvas: vi.fn().mockRejectedValue(new Error("boom")),
}));

import "@testing-library/jest-dom";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DIN_5008_B } from "@/lib/standards/din5008";
import { renderPdfToCanvas } from "@/lib/pdf/preview";
import { Preview, type PreviewProps } from "./Preview";

const props: PreviewProps = {
  bytes: new Uint8Array([1]),
  standard: DIN_5008_B,
  overflow: [],
};

describe("Preview", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders the pdf bytes onto the canvas", async () => {
    render(<Preview {...props} />);
    await waitFor(() => expect(renderPdfToCanvas).toHaveBeenCalled());
  });

  it("clears the canvas on error", async () => {
    const clearRect = vi.fn();
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      clearRect,
    } as unknown as CanvasRenderingContext2D);
    render(<Preview {...props} />);
    await waitFor(() => expect(clearRect).toHaveBeenCalled());
  });

  it("clears stale pixels when bytes are removed", async () => {
    const clearRect = vi.fn();
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      clearRect,
    } as unknown as CanvasRenderingContext2D);
    const { rerender } = render(<Preview {...props} />);
    await waitFor(() => expect(clearRect).toHaveBeenCalled());
    clearRect.mockClear();
    rerender(<Preview {...props} bytes={null} />);
    const canvas = document.querySelector("canvas")!;
    await waitFor(() => expect(clearRect).toHaveBeenCalledWith(0, 0, canvas.width, canvas.height));
  });

  it("starts a render only after the previous one finished", async () => {
    let finishFirst = () => {};
    vi.mocked(renderPdfToCanvas).mockImplementationOnce(
      () => new Promise<void>((resolve) => (finishFirst = resolve)),
    );
    const { rerender } = render(<Preview {...props} />);
    await waitFor(() => expect(renderPdfToCanvas).toHaveBeenCalledTimes(1));
    rerender(<Preview {...props} bytes={new Uint8Array([2])} />);
    await new Promise((r) => setTimeout(r, 10));
    expect(renderPdfToCanvas).toHaveBeenCalledTimes(1);

    finishFirst();
    await waitFor(() => expect(renderPdfToCanvas).toHaveBeenCalledTimes(2));
  });

  it("draws a guide per zone at its position on the page", () => {
    render(<Preview {...props} />);
    const address = screen.getByTestId("guide-address");
    expect(address).toHaveTextContent("Anschrift");
    expect(address.style.left).toBe(`${(25 / 210) * 100}%`);
    expect(address.style.top).toBe(`${(50 / 297) * 100}%`);
    expect(screen.getByTestId("guide-letterhead")).toHaveTextContent("Briefkopf");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("marks overflowing zones and names them", () => {
    render(<Preview {...props} overflow={["address", "subject"]} />);
    expect(screen.getByTestId("guide-address")).toHaveClass("bg-red-600/30");
    expect(screen.getByTestId("guide-body")).not.toHaveClass("bg-red-600/30");
    expect(screen.getByRole("alert")).toHaveTextContent("Zu viel Text für: Anschrift, Betreff");
  });

  it("hides the guides when switched off or when there is no page", () => {
    const { rerender } = render(<Preview {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Hilfslinien ausblenden" }));
    expect(screen.queryByTestId("guide-address")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Hilfslinien einblenden" }));
    expect(screen.getByTestId("guide-address")).toBeInTheDocument();
    rerender(<Preview {...props} bytes={null} />);
    expect(screen.queryByTestId("guide-address")).not.toBeInTheDocument();
  });
});
