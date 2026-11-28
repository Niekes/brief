/**
 * @vitest-environment jsdom
 */
import { vi } from "vitest";

const previewState = {
  bytes: null as Uint8Array | null,
  loading: true,
  error: "preview-err" as string | null,
  overflow: [] as string[],
};

vi.mock("@/features/letter/render", () => ({
  renderLetterToBytes: vi.fn().mockResolvedValue(new Uint8Array([1])),
}));
vi.mock("@/features/letter/usePdfPreview", () => ({
  usePdfPreview: vi.fn(() => previewState),
}));

vi.mock("@/lib/storage/snippets", () => ({
  saveSnippet: vi.fn().mockResolvedValue(undefined),
  loadSnippet: vi.fn().mockResolvedValue("loaded"),
  listSnippetKeys: vi.fn().mockResolvedValue(["k1"]),
  deleteSnippet: vi.fn().mockResolvedValue(undefined),
}));

import "@testing-library/jest-dom";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import App from "./App";

// Radix opens menus and selects on pointerdown, not click.
const open = (trigger: HTMLElement) =>
  fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false, pointerType: "mouse" });
const loadMenus = () => screen.getAllByRole("button", { name: "Laden…" });

const createObjectURL = vi.fn(() => "blob:url");
const revokeObjectURL = vi.fn();
URL.createObjectURL = createObjectURL;
URL.revokeObjectURL = revokeObjectURL;
const anchorClick = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
Object.defineProperty(window, "prompt", { value: () => "mykey", writable: true });

describe("App", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    previewState.loading = true;
    previewState.error = "preview-err";
  });

  it("renders heading and standard selector", () => {
    render(<App />);
    expect(screen.getByText("brief")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Norm" })).toHaveTextContent("DIN 5008 Form B");
  });

  it("types into fields", () => {
    render(<App />);
    const ta = screen.getByLabelText("Anschrift");
    fireEvent.change(ta, { target: { value: "hello" } });
    expect(ta).toHaveValue("hello");
  });

  it("changes the standard", () => {
    render(<App />);
    const select = screen.getByRole("combobox", { name: "Norm" });
    open(select);
    fireEvent.click(screen.getByRole("option", { name: "DIN 5008 Form A" }));
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(select).toHaveTextContent("DIN 5008 Form A");
  });

  it("passes an uploaded logo to the letter", async () => {
    render(<App />);
    const file = new File(["x"], "a.png", { type: "image/png" });
    fireEvent.change(screen.getByLabelText("Logo"), { target: { files: [file] } });

    const { usePdfPreview } = await import("@/features/letter/usePdfPreview");
    await waitFor(() =>
      expect(usePdfPreview).toHaveBeenLastCalledWith(
        expect.objectContaining({
          content: expect.objectContaining({ logo: "data:image/png;base64,eA==" }),
        }),
      ),
    );
  });

  it("prints today's date and lets the writer change it", async () => {
    vi.useFakeTimers({ now: new Date(2026, 10, 28), toFake: ["Date"] });
    try {
      render(<App />);
      const input = screen.getByLabelText("Datum");
      expect(input).toHaveValue("28.11.2026");
      fireEvent.change(input, { target: { value: "01.12.2026" } });

      const { usePdfPreview } = await import("@/features/letter/usePdfPreview");
      expect(usePdfPreview).toHaveBeenLastCalledWith(
        expect.objectContaining({ content: expect.objectContaining({ date: "01.12.2026" }) }),
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it("saves a snippet with a name", async () => {
    const { saveSnippet } = await import("@/lib/storage/snippets");
    render(<App />);
    await waitFor(() => expect(loadMenus()[1]).toBeEnabled());
    fireEvent.change(screen.getByLabelText("Anschrift"), { target: { value: "hello" } });
    fireEvent.click(screen.getAllByRole("button", { name: "Speichern" })[1]!);

    await waitFor(() => expect(saveSnippet).toHaveBeenCalledWith("address", "mykey", "hello"));
    open(loadMenus()[1]!);
    expect(await screen.findByRole("menuitem", { name: "mykey" })).toBeInTheDocument();
  });

  it("does not save an empty snippet", async () => {
    const { saveSnippet } = await import("@/lib/storage/snippets");
    render(<App />);
    fireEvent.click(screen.getAllByRole("button", { name: "Speichern" })[1]!);
    await waitFor(() => expect(saveSnippet).not.toHaveBeenCalled());
  });

  it("loads a snippet into the field", async () => {
    const { loadSnippet } = await import("@/lib/storage/snippets");
    render(<App />);
    await waitFor(() => expect(loadMenus()[1]).toBeEnabled());
    open(loadMenus()[1]!);
    fireEvent.click(await screen.findByRole("menuitem", { name: "k1" }));

    await waitFor(() => expect(loadSnippet).toHaveBeenCalledWith("address", "k1"));
    await waitFor(() => expect(screen.getByLabelText("Anschrift")).toHaveValue("loaded"));
  });

  it("disables Laden… for fields without snippets", async () => {
    const { listSnippetKeys } = await import("@/lib/storage/snippets");
    (listSnippetKeys as ReturnType<typeof vi.fn>).mockResolvedValue([]);
    try {
      render(<App />);
      await waitFor(() => expect(listSnippetKeys).toHaveBeenCalledTimes(5));
      for (const menu of loadMenus()) expect(menu).toBeDisabled();
    } finally {
      (listSnippetKeys as ReturnType<typeof vi.fn>).mockResolvedValue(["k1"]);
    }
  });

  it("exports a fresh pdf", async () => {
    const { renderLetterToBytes } = await import("@/features/letter/render");
    render(<App />);
    fireEvent.click(screen.getByText("Speichern als PDF"));

    await waitFor(() => expect(screen.getByText("Fertig.")).toBeInTheDocument());
    expect(renderLetterToBytes).toHaveBeenCalledWith(
      expect.objectContaining({ fileName: "brief" }),
    );
    expect(createObjectURL).toHaveBeenCalled();
    expect(anchorClick).toHaveBeenCalled();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:url");
  });

  it("reports export errors", async () => {
    const { renderLetterToBytes } = await import("@/features/letter/render");
    (renderLetterToBytes as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error("boom"));
    render(<App />);
    fireEvent.click(screen.getByText("Speichern als PDF"));

    await waitFor(() => expect(screen.getByText("Fehler: Error: boom")).toBeInTheDocument());
  });

  it("changes the filename", () => {
    render(<App />);
    const input = screen.getByLabelText("Dateiname");
    fireEvent.change(input, { target: { value: "x" } });
    expect(input).toHaveValue("x");
  });

  it("hides loading and error when idle", () => {
    previewState.loading = false;
    previewState.error = null;
    render(<App />);
    expect(screen.queryByText("Vorschau wird generiert…")).not.toBeInTheDocument();
    expect(screen.queryByText("preview-err")).not.toBeInTheDocument();
  });
});
