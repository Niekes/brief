import { vi } from "vitest";

vi.mock("@/features/letter/render", () => ({
  renderLetterToBytes: vi.fn().mockResolvedValue(new Uint8Array([1])),
}));

vi.mock("@/lib/storage/snippets", () => ({
  saveSnippet: vi.fn().mockResolvedValue(undefined),
  loadSnippet: vi.fn().mockResolvedValue("loaded"),
  listSnippetKeys: vi.fn().mockResolvedValue(["k1"]),
  deleteSnippet: vi.fn().mockResolvedValue(undefined),
}));

import { render, screen, waitFor } from "@testing-library/react";
import { userEvent } from "vitest/browser";
import { afterEach, beforeEach, describe, expect, it, type MockInstance } from "vitest";
import { clear } from "idb-keyval";
import fontUrl from "pdfjs-dist/standard_fonts/LiberationSans-Regular.ttf?url";
import { renderLetterToBytes } from "@/features/letter/render";
import { listSnippetKeys, loadSnippet, saveSnippet } from "@/lib/storage/snippets";
import App from "./App";

const loadMenus = () => screen.getAllByRole("button", { name: "Laden…" });
const field = (name: string) => screen.getByRole("textbox", { name });
const lastDoc = () => vi.mocked(renderLetterToBytes).mock.lastCall![0];
const printed = () =>
  lastDoc()
    .layout.flat()
    .map((line) => line.runs[0]!.text);

async function type(name: string, text: string) {
  await userEvent.click(field(name));
  await userEvent.keyboard(text);
}

const fontFile = async () =>
  new File([await (await fetch(fontUrl)).arrayBuffer()], "Liberation.ttf", { type: "font/ttf" });

describe("App", () => {
  let revoke: MockInstance;
  let download: MockInstance;

  beforeEach(async () => {
    vi.clearAllMocks();
    vi.spyOn(window, "prompt").mockReturnValue("mykey");
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:url");
    revoke = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    download = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    await clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("opens on the Editor with today's date in the Info block", () => {
    vi.useFakeTimers({ now: new Date(2026, 10, 28), toFake: ["Date"] });
    try {
      render(<App />);
      expect(screen.getByText("brief")).toBeInTheDocument();
      expect(screen.getByRole("combobox", { name: "Norm" })).toHaveTextContent("DIN 5008 Form B");
      expect(field("Datum")).toHaveTextContent("28.11.2026");
      expect(screen.getByRole("button", { name: "Editor" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it("exports what the writer typed into the Editor", async () => {
    render(<App />);
    await type("Anschrift", "Herr Muster");
    await type("Text", "Hallo");
    await userEvent.click(field("Datum"));
    getSelection()!.selectAllChildren(field("Datum"));
    await userEvent.keyboard("01.12.2026");
    await userEvent.click(screen.getByRole("button", { name: "Speichern als PDF" }));

    await waitFor(() => expect(screen.getByText("Fertig.")).toBeInTheDocument());
    expect(printed()).toEqual(expect.arrayContaining(["Herr Muster", "Hallo", "01.12.2026"]));
    expect(lastDoc()).toMatchObject({ fileName: "brief", font: null, logo: null });
    expect(download).toHaveBeenCalled();
    expect(revoke).toHaveBeenCalledWith("blob:url");
  });

  it("reports export errors", async () => {
    vi.mocked(renderLetterToBytes).mockRejectedValueOnce(new Error("boom"));
    render(<App />);
    await userEvent.click(screen.getByRole("button", { name: "Speichern als PDF" }));
    expect(await screen.findByText("Fehler: Error: boom")).toBeInTheDocument();
  });

  it("changes the standard and the file name", async () => {
    render(<App />);
    await userEvent.click(screen.getByRole("combobox", { name: "Norm" }));
    await userEvent.click(screen.getByRole("option", { name: "DIN 5008 Form A" }));
    expect(await screen.findByRole("combobox", { name: "Norm" })).toHaveTextContent(
      "DIN 5008 Form A",
    );

    await userEvent.fill(screen.getByLabelText("Dateiname"), "angebot");
    await userEvent.click(screen.getByRole("button", { name: "Speichern als PDF" }));
    await waitFor(() => expect(lastDoc().fileName).toBe("angebot"));
    expect(lastDoc().standard.id).toBe("din-5008-a");
  });

  it("shows the letter as printed in the Preview tab, without editing tools", async () => {
    render(<App />);
    await type("Betreff", "Angebot");
    await userEvent.click(screen.getByRole("button", { name: "Vorschau" }));

    expect(await screen.findByText(/Vorschau wird generiert|Error/)).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Norm" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Hilfslinien/ })).not.toBeInTheDocument();
    expect(printed()).toContain("Angebot");

    // Exporting from the Preview prints exactly what it shows.
    const shown = lastDoc();
    await userEvent.click(screen.getByRole("button", { name: "Speichern als PDF" }));
    await waitFor(() => expect(screen.getByText("Fertig.")).toBeInTheDocument());
    expect(lastDoc()).toBe(shown);

    await userEvent.click(screen.getByRole("button", { name: "Editor" }));
    expect(field("Betreff")).toHaveTextContent("Angebot");
  });

  it("toggles the Guides", async () => {
    render(<App />);
    expect(screen.getByTestId("guide-address")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Hilfslinien ausblenden" }));
    expect(screen.queryByTestId("guide-address")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Hilfslinien einblenden" }));
    expect(screen.getByTestId("guide-address")).toBeInTheDocument();
  });

  it("adds a logo by clicking the Letterhead", async () => {
    vi.spyOn(HTMLInputElement.prototype, "click").mockImplementation(function (
      this: HTMLInputElement,
    ) {
      const files = new DataTransfer();
      files.items.add(new File(["x"], "a.png", { type: "image/png" }));
      this.files = files.files;
      this.dispatchEvent(new Event("change"));
    });
    render(<App />);
    await userEvent.click(screen.getByRole("button", { name: "Logo wählen" }));
    expect(await screen.findByRole("img", { name: "Logo" })).toHaveAttribute(
      "src",
      "data:image/png;base64,eA==",
    );
  });

  it("sets the letter in an uploaded font, keeps it, and goes back to Inter", async () => {
    const { unmount } = render(<App />);
    await userEvent.upload(screen.getByLabelText("Schrift"), await fontFile());

    expect(await screen.findByText("Liberation.ttf")).toBeInTheDocument();
    expect(screen.getByTestId("paper").style.fontFamily).toContain("Letter font");
    await userEvent.click(screen.getByRole("button", { name: "Speichern als PDF" }));
    await waitFor(() => expect(lastDoc().font?.name).toBe("Liberation.ttf"));

    // Still there after a reload.
    unmount();
    render(<App />);
    expect(await screen.findByText("Liberation.ttf")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Standardschrift" }));
    expect(await screen.findByText("Inter")).toBeInTheDocument();
    expect(screen.getByTestId("paper").style.fontFamily).not.toContain("Letter font");
  });

  it("refuses a file that is not a font", async () => {
    render(<App />);
    await userEvent.upload(
      screen.getByLabelText("Schrift"),
      new File(["kein font"], "notiz.ttf", { type: "font/ttf" }),
    );
    expect(
      await screen.findByText("notiz.ttf ist keine lesbare Schriftdatei."),
    ).toBeInTheDocument();
    expect(screen.getByText("Inter")).toBeInTheDocument();
  });

  it("clears an upload error when the writer goes back to Inter", async () => {
    render(<App />);
    await userEvent.upload(screen.getByLabelText("Schrift"), await fontFile());
    await userEvent.upload(
      screen.getByLabelText("Schrift"),
      new File(["kein font"], "notiz.ttf", { type: "font/ttf" }),
    );
    expect(
      await screen.findByText("notiz.ttf ist keine lesbare Schriftdatei."),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Standardschrift" }));
    await waitFor(() =>
      expect(
        screen.queryByText("notiz.ttf ist keine lesbare Schriftdatei."),
      ).not.toBeInTheDocument(),
    );
  });

  it("refuses a font format the PDF renderer cannot read, even when picked via All files", async () => {
    render(<App />);
    const woff = new File([await (await fontFile()).arrayBuffer()], "Liberation.woff");
    await userEvent.upload(screen.getByLabelText("Schrift"), woff);

    expect(
      await screen.findByText("Liberation.woff: nur .ttf, .otf oder .woff2 möglich."),
    ).toBeInTheDocument();
    expect(screen.getByText("Inter")).toBeInTheDocument();
  });

  it("offers only font formats the PDF renderer reads", () => {
    render(<App />);
    expect(screen.getByLabelText("Schrift")).toHaveAttribute("accept", ".ttf,.otf,.woff2");
  });

  it("saves a Field's text as a snippet and loads it back", async () => {
    render(<App />);
    await waitFor(() => expect(loadMenus()[1]).toBeEnabled());
    await type("Anschrift", "hello");
    await userEvent.click(screen.getAllByRole("button", { name: "Speichern" })[1]!);
    await waitFor(() => expect(saveSnippet).toHaveBeenCalledWith("address", "mykey", "hello"));

    await userEvent.click(loadMenus()[1]!);
    await userEvent.click(await screen.findByRole("menuitem", { name: "k1" }));
    await waitFor(() => expect(loadSnippet).toHaveBeenCalledWith("address", "k1"));
    await waitFor(() => expect(field("Anschrift")).toHaveTextContent("loaded"));
  });

  it("does not save an empty snippet", async () => {
    render(<App />);
    await userEvent.click(screen.getAllByRole("button", { name: "Speichern" })[1]!);
    await waitFor(() => expect(saveSnippet).not.toHaveBeenCalled());
  });

  it("disables Laden… for fields without snippets", async () => {
    vi.mocked(listSnippetKeys).mockResolvedValue([]);
    try {
      render(<App />);
      await waitFor(() => expect(listSnippetKeys).toHaveBeenCalledTimes(5));
      for (const menu of loadMenus()) expect(menu).toBeDisabled();
    } finally {
      vi.mocked(listSnippetKeys).mockResolvedValue(["k1"]);
    }
  });
});
