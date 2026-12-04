import { vi } from "vitest";

vi.mock("@/features/letter/render", () => ({
  renderLetterToBytes: vi.fn().mockResolvedValue(new Uint8Array([1])),
}));

import { act, render, screen, waitFor, within } from "@testing-library/react";
import { userEvent } from "vitest/browser";
import { afterEach, beforeEach, describe, expect, it, type MockInstance } from "vitest";
import { clear } from "idb-keyval";
import { saveLetterFont } from "@/lib/storage/letter-font";
import i18n from "i18next";
import fontUrl from "pdfjs-dist/standard_fonts/LiberationSans-Regular.ttf?url";
import { renderLetterToBytes } from "@/features/letter/render";
import App from "./App";

/** A Menubar entry (menu, item, submenu, choice) by its exact text, while its menu is open. */
const entry = (name: string) =>
  [...document.querySelectorAll<HTMLElement>('[role^="menuitem"]')].find(
    (el) => el.textContent === name,
  );

/** Clicks through the Menubar, from a menu down to the entry at the end of the path. */
async function menu(...path: string[]) {
  for (const name of path) {
    const el = await vi.waitFor(() => entry(name) ?? Promise.reject(new Error(`no entry ${name}`)));
    await userEvent.click(el);
  }
}

/** Answers the next hidden file picker with this file and reports what it accepted. */
function nextFile(file: File) {
  const accepted: string[] = [];
  vi.spyOn(HTMLInputElement.prototype, "click").mockImplementationOnce(function (
    this: HTMLInputElement,
  ) {
    accepted.push(this.accept);
    const files = new DataTransfer();
    files.items.add(file);
    this.files = files.files;
    this.dispatchEvent(new Event("change"));
  });
  return accepted;
}

async function uploadFont(file: File) {
  const accepted = nextFile(file);
  await menu("Font", "Upload…");
  return accepted;
}

/** Checks that the Font menu ticks this font, the Letter font. */
async function shownFont(name: string) {
  await menu("Font");
  await vi.waitFor(() => expect(entry(name)).toHaveAttribute("aria-checked", "true"));
  await userEvent.keyboard("{Escape}");
}

/** Whether the browser has loaded a face of this family. */
const loaded = (family: string) =>
  [...document.fonts].some((f) => f.family.replaceAll('"', "") === family && f.status === "loaded");
/** How an element looks once the pointer rests on it and its transitions have ended. */
async function hovered(el: Element) {
  await userEvent.hover(el);
  await Promise.all(el.getAnimations().map((a) => a.finished));
  const { backgroundColor, color } = getComputedStyle(el);
  return { backgroundColor, color };
}

/** Renders the app and waits for the Editor, which shows once its fonts have loaded. */
async function renderApp() {
  const result = render(<App />);
  await screen.findByTestId("paper");
  return result;
}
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

/** Opens the Export dialog and exports once the PDF is ready. */
async function exportPdf() {
  await menu("File", "Save as PDF…");
  const button = await screen.findByRole("button", { name: "Export PDF" });
  await vi.waitFor(() => expect(button).toBeEnabled());
  await userEvent.click(button);
}

/** Saves the letter as a Template under this name. */
async function saveTemplate(name: string) {
  await menu("Templates", "Save as Template…");
  const dialog = await screen.findByRole("dialog", { name: "Save as Template" });
  await userEvent.fill(within(dialog).getByLabelText("Name"), name);
  await userEvent.keyboard("{Enter}");
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
}

const fontFile = async () =>
  new File([await (await fetch(fontUrl)).arrayBuffer()], "Liberation.ttf", { type: "font/ttf" });

describe("App", () => {
  let revoke: MockInstance;
  let download: MockInstance;

  beforeEach(async () => {
    vi.clearAllMocks();
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:url");
    revoke = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    download = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    await clear();
    localStorage.clear();
    await i18n.changeLanguage("en");
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  /** The file name of the last download. */
  const saved = () => (download.mock.contexts.at(-1) as HTMLAnchorElement).download;

  it("opens on an empty Editor, with no Letter date", async () => {
    await renderApp();
    const heading = screen.getByRole("heading", { level: 1, name: "brief" });
    expect(within(heading).getByRole("img", { name: "brief" })).toBeInTheDocument();
    expect(field("Info block")).toHaveTextContent("");
    expect(screen.queryByRole("textbox", { name: "Date" })).not.toBeInTheDocument();
  });

  it("exports what the writer typed into the Editor", async () => {
    await renderApp();
    await type("Address", "Herr Muster");
    await type("Info block", "01.12.2026");
    await type("Body", "Hallo");
    await exportPdf();

    expect(printed()).toEqual(expect.arrayContaining(["Herr Muster", "Hallo", "01.12.2026"]));
    expect(lastDoc()).toMatchObject({ font: null, logo: null });
    expect(saved()).toBe("brief.pdf");
    expect(revoke).toHaveBeenCalledWith("blob:url");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("asks for a star and a sponsor while exporting", async () => {
    await renderApp();
    await menu("File", "Save as PDF…");
    const dialog = await screen.findByRole("dialog", { name: "Export" });
    expect(within(dialog).getByRole("link", { name: /Star/ })).toHaveAttribute(
      "href",
      "https://github.com/Niekes/brief",
    );
    expect(within(dialog).getByRole("link", { name: "Sponsor" })).toHaveAttribute(
      "href",
      "https://github.com/sponsors/niekes",
    );
    expect(within(dialog).getByText("1 KB")).toBeInTheDocument();
  });

  it("hovers every control in the language dropdown's tone, keeping its text, in both themes", async () => {
    await renderApp();
    const theme = screen.getByRole("group", { name: "Theme" });
    // Light last, so the tests after this one run in it.
    for (const name of ["Dark", "Light"]) {
      await userEvent.click(within(theme).getByRole("button", { name }));
      const { backgroundColor: tone } = await hovered(
        screen.getByRole("combobox", { name: "Language" }),
      );
      expect(tone).not.toBe("rgba(0, 0, 0, 0)");
      const looksRight = async (el: Element) => {
        const { color } = getComputedStyle(el);
        expect(await hovered(el)).toEqual({ backgroundColor: tone, color });
      };

      await looksRight(entry("File")!);
      await looksRight(screen.getByRole("link", { name: "brief on GitHub" }));
      await looksRight(screen.getByRole("tab", { name: "Preview" }));
      await looksRight(within(theme).getByRole("button", { name: "System" }));
      await menu("Templates");
      await looksRight(entry("Save as Template…")!);
      // The open menu's trigger keeps the tone, too.
      expect(getComputedStyle(entry("Templates")!).backgroundColor).toBe(tone);
      await userEvent.click(entry("Save as Template…")!);
      await looksRight(await screen.findByRole("button", { name: "Cancel" }));
      await looksRight(screen.getByRole("button", { name: "Close" }));
      // A disabled button does not answer the pointer at all.
      const save = screen.getByRole("button", { name: "Save" });
      expect(save).toBeDisabled();
      const { backgroundColor: rest } = getComputedStyle(save);
      expect((await hovered(save)).backgroundColor).toBe(rest);
      await userEvent.keyboard("{Escape}");
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
      await menu("File", "Save as PDF…");
      await looksRight(await screen.findByRole("link", { name: /Star/ }));
      await userEvent.keyboard("{Escape}");
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    }
  });

  it("links to the source from the app bar, in a new tab", async () => {
    await renderApp();
    const link = within(screen.getByRole("banner")).getByRole("link", { name: "brief on GitHub" });
    expect(link).toHaveAttribute("href", "https://github.com/Niekes/brief");
    expect(link).toHaveAttribute("target", "_blank");
  });

  it("links the project and its support in the footer, and says the letter stays local", async () => {
    await renderApp();
    const footer = within(screen.getByRole("contentinfo"));
    const href = (name: string) => {
      const link = footer.getByRole("link", { name });
      // A new tab, because following a link in this one would lose the unsaved letter.
      expect(link).toHaveAttribute("target", "_blank");
      return link.getAttribute("href");
    };
    expect(href("Source code")).toBe("https://github.com/Niekes/brief");
    expect(href("Report an issue")).toBe("https://github.com/Niekes/brief/issues");
    expect(href("npm package")).toBe("https://www.npmjs.com/package/@niekes/brief");
    expect(href("MIT License")).toBe("https://github.com/Niekes/brief/blob/main/LICENSE");
    expect(href("Sponsor")).toBe("https://github.com/sponsors/niekes");
    expect(href("Star on GitHub")).toBe("https://github.com/Niekes/brief");
    expect(footer.getByRole("img", { name: "brief" })).toBeInTheDocument();
    expect(
      footer.getByText("No account, no upload: your letter never leaves your browser."),
    ).toBeInTheDocument();
  });

  it("reports export errors and keeps the dialog open", async () => {
    vi.mocked(renderLetterToBytes).mockRejectedValueOnce(new Error("boom"));
    await renderApp();
    await menu("File", "Save as PDF…");
    expect(await screen.findByText("Error: Error: boom")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Export PDF" })).toBeDisabled();
  });

  it("warns about Overflow in the dialog but still exports", async () => {
    await renderApp();
    await type("Address", "Zeile{Enter}".repeat(12));
    await menu("File", "Save as PDF…");
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Too much text for: Address")).toBeInTheDocument();
    await userEvent.click(await within(dialog).findByRole("button", { name: "Export PDF" }));
    expect(download).toHaveBeenCalled();
  });

  it("changes the standard and names the file in the dialog, which keeps the name", async () => {
    await renderApp();
    await menu("Letter");
    expect(entry("DIN 5008 Form B")).toHaveAttribute("aria-checked", "true");
    await menu("DIN 5008 Form A");
    await menu("Letter");
    expect(entry("DIN 5008 Form A")).toHaveAttribute("aria-checked", "true");
    await userEvent.keyboard("{Escape}");

    await menu("File", "Save as PDF…");
    const name = await screen.findByLabelText<HTMLInputElement>("File name");
    await vi.waitFor(() => expect(name).toHaveFocus());
    expect([name.selectionStart, name.selectionEnd]).toEqual([0, "brief".length]);
    await userEvent.fill(name, "   ");
    expect(screen.getByRole("button", { name: "Export PDF" })).toBeDisabled();
    await userEvent.keyboard("{Enter}");
    expect(download).not.toHaveBeenCalled();
    await userEvent.fill(name, " angebot.pdf ");
    await vi.waitFor(() =>
      expect(screen.getByRole("button", { name: "Export PDF" })).toBeEnabled(),
    );
    await userEvent.keyboard("{Enter}");

    await waitFor(() => expect(saved()).toBe("angebot.pdf"));
    expect(lastDoc().standard.id).toBe("din-5008-a");
    await menu("File", "Save as PDF…");
    expect(await screen.findByLabelText("File name")).toHaveValue(" angebot.pdf ");
  });

  it("shows the letter as printed in the Preview tab, without editing tools", async () => {
    await renderApp();
    await type("Subject", "Angebot");
    const tab = (name: string) => screen.getByRole("tab", { name });
    expect(tab("Editor")).toHaveAttribute("aria-selected", "true");
    await userEvent.click(tab("Preview"));
    await waitFor(() => expect(tab("Preview")).toHaveAttribute("aria-selected", "true"));

    expect(await screen.findByText(/Generating preview|Error/)).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Body" })).not.toBeInTheDocument();
    await menu("Letter");
    expect(entry("DIN 5008 Form B")).toHaveAttribute("data-disabled");
    await userEvent.keyboard("{Escape}");
    await menu("Font");
    expect(entry("Inter")).toHaveAttribute("data-disabled");
    await userEvent.keyboard("{Escape}");
    await menu("View");
    expect(entry("Show guides")).toHaveAttribute("data-disabled");
    // The tabs are the only way to switch, so View no longer offers it.
    expect(entry("Editor")).toBeUndefined();
    await userEvent.keyboard("{Escape}");
    expect(printed()).toContain("Angebot");

    // One click measures and renders the letter once.
    expect(renderLetterToBytes).toHaveBeenCalledTimes(1);

    // Exporting from the Preview prints exactly what it shows.
    const shown = lastDoc();
    await exportPdf();
    expect(lastDoc()).toBe(shown);

    // The closing Export dialog hides the page from assistive tech until it is gone.
    await userEvent.click(await screen.findByRole("tab", { name: "Editor" }));
    expect(field("Subject")).toHaveTextContent("Angebot");
  });

  it("lands Tab on the first menu, whichever menu was used last", async () => {
    await renderApp();
    await menu("View");
    await userEvent.keyboard("{Escape}");
    // Closing a menu hands focus back to its own trigger.
    expect(entry("View")).toHaveFocus();

    within(screen.getByRole("banner")).getByRole("link", { name: "brief on GitHub" }).focus();
    await userEvent.tab();
    expect(entry("File")).toHaveFocus();

    screen.getByRole("tab", { name: "Editor" }).focus();
    await userEvent.tab({ shift: true });
    expect(entry("File")).toHaveFocus();
  });

  it("numbers the pages as picked under Letter, in the Editor and the export", async () => {
    await renderApp();
    await userEvent.click(field("Body"));
    document.execCommand("insertText", false, "Zeile\n".repeat(50));
    await waitFor(() => expect(screen.getAllByTestId("page-break")).toHaveLength(1));
    expect(screen.queryByTestId("page-number")).not.toBeInTheDocument();

    // The choices read as they print: the word is the Interface language's.
    await menu("Letter", "Page number: None");
    expect([entry("1/2"), entry("Page 1"), entry("1")]).not.toContain(undefined);
    await menu("Page 1");
    const numbers = () => screen.getAllByTestId("page-number").map((n) => n.textContent);
    expect(numbers()).toEqual(["Page 1", "Page 2"]);

    await exportPdf();
    expect(lastDoc().pageNumber).toEqual({ format: "word", word: "Page" });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    await act(() => i18n.changeLanguage("de"));
    expect(numbers()).toEqual(["Seite 1", "Seite 2"]);
    await menu("Brief", "Seitenzahl: Seite 1", "Keine");
    expect(screen.queryByTestId("page-number")).not.toBeInTheDocument();
  });

  it("toggles the Guides", async () => {
    await renderApp();
    expect(screen.getByTestId("guide-address")).toBeInTheDocument();
    await menu("View", "Show guides");
    expect(screen.queryByTestId("guide-address")).not.toBeInTheDocument();
    await menu("View", "Show guides");
    expect(screen.getByTestId("guide-address")).toBeInTheDocument();
  });

  it("adds a logo by clicking the Letterhead", async () => {
    nextFile(new File(["x"], "a.png", { type: "image/png" }));
    await renderApp();
    await userEvent.click(screen.getByRole("button", { name: "Choose logo" }));
    expect(await screen.findByRole("img", { name: "Logo" })).toHaveAttribute(
      "src",
      "data:image/png;base64,eA==",
    );
  });

  it("sets the letter in an uploaded font, keeps it, and goes back to Inter", async () => {
    const { unmount } = await renderApp();
    expect(await uploadFont(await fontFile())).toEqual([".ttf,.otf,.woff2"]);

    await shownFont("Liberation.ttf");
    expect(screen.getByTestId("paper").style.fontFamily).toContain("Letter font");
    await exportPdf();
    expect(lastDoc().font?.name).toBe("Liberation.ttf");

    // Still there after a reload, listed in its own face; picking it again keeps it.
    unmount();
    await renderApp();
    await menu("Font", "Liberation.ttf");
    await shownFont("Liberation.ttf");
    await menu("Font");
    expect(getComputedStyle(entry("Liberation.ttf")!).fontFamily).toMatch(/^"Letter font"/);
    await userEvent.keyboard("{Escape}");

    await menu("Font", "Inter");
    await shownFont("Inter");
    expect(screen.getByTestId("paper").style.fontFamily).not.toContain("Letter font");
    await menu("Font");
    expect(entry("Liberation.ttf")).toBeUndefined();
  });

  it("sets the letter in a Built-in font and keeps it", async () => {
    const { unmount } = await renderApp();
    await menu("Font", "Fraunces");
    await shownFont("Fraunces");
    expect(screen.getByTestId("paper").style.fontFamily).toContain("Letter font");
    await exportPdf();
    expect(lastDoc().font).toEqual({ name: "Fraunces" });

    unmount();
    await renderApp();
    await shownFont("Fraunces");
  });

  it("lists every Built-in font in its own face, under a menu of its own", async () => {
    await renderApp();
    await menu("Font");
    for (const name of ["Inter", "Roboto", "Fraunces"]) {
      expect(getComputedStyle(entry(name)!).fontFamily).toMatch(new RegExp(`^"?${name}"?,`));
      await vi.waitFor(() => expect(loaded(name)).toBe(true));
    }
  });

  it("falls back to Inter when the stored font no longer loads", async () => {
    await saveLetterFont({ name: "Gone" });
    await renderApp();
    await shownFont("Inter");
  });

  it("refuses a file that is not a font", async () => {
    await renderApp();
    await uploadFont(new File(["kein font"], "notiz.ttf", { type: "font/ttf" }));
    expect(await screen.findByText("notiz.ttf is not a readable font file.")).toBeInTheDocument();
    await shownFont("Inter");
  });

  it("clears an upload error when the writer goes back to Inter", async () => {
    await renderApp();
    await uploadFont(await fontFile());
    await shownFont("Liberation.ttf");
    nextFile(new File(["kein font"], "notiz.ttf", { type: "font/ttf" }));
    await menu("Font", "Upload…");
    expect(await screen.findByText("notiz.ttf is not a readable font file.")).toBeInTheDocument();

    await menu("Font", "Inter");
    await waitFor(() =>
      expect(screen.queryByText("notiz.ttf is not a readable font file.")).not.toBeInTheDocument(),
    );
  });

  it("refuses a font format the PDF renderer cannot read, even when picked via All files", async () => {
    await renderApp();
    const woff = new File([await (await fontFile()).arrayBuffer()], "Liberation.woff");
    await uploadFont(woff);

    expect(
      await screen.findByText("Liberation.woff: only .ttf, .otf or .woff2 allowed."),
    ).toBeInTheDocument();
    await shownFont("Inter");
  });

  it("applies the Built-in Template in the Interface language, keeping the Address", async () => {
    await renderApp();
    await type("Address", "Herr Muster");
    await userEvent.click(screen.getByRole("combobox", { name: "Language" }));
    await userEvent.click(screen.getByRole("option", { name: "Deutsch" }));

    await menu("Vorlagen", "Kündigung");
    expect(field("Betreff")).toHaveTextContent("Kündigung meines Vertrags Nr. [Vertragsnummer]");
    expect(field("Text")).toHaveTextContent(/^Sehr geehrte Damen und Herren,/);
    expect(field("Anschrift")).toHaveTextContent("Herr Muster");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("asks before a Template replaces text, and keeps the text on Cancel", async () => {
    await renderApp();
    await type("Body", "My own text");
    await menu("Templates", "Termination of contract");
    const dialog = await screen.findByRole("dialog", { name: "Replace your text?" });
    expect(dialog).toHaveTextContent("Body");
    expect(dialog).not.toHaveTextContent("Subject");
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(field("Body")).toHaveTextContent("My own text");

    await menu("Templates", "Termination of contract");
    await userEvent.click(await screen.findByRole("button", { name: "Replace" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(field("Body")).toHaveTextContent(/^Dear Sir or Madam,/);
  });

  it("saves the whole letter as a Template, keeps it, and applies it to a new letter", async () => {
    nextFile(new File(["x"], "a.png", { type: "image/png" }));
    const { unmount } = await renderApp();
    await userEvent.click(screen.getByRole("button", { name: "Choose logo" }));
    await screen.findByRole("img", { name: "Logo" });
    await menu("Letter", "CTT 110×230 Two Windows");
    await menu("Letter", "Page number: None", "1/2");
    await type("Address", "Herr Muster");
    await type("Subject", "Angebot");

    await saveTemplate("Mine");

    // Still there after a reload, and applied to an empty letter without asking.
    unmount();
    await renderApp();
    await menu("Templates", "Mine");
    expect(field("Address")).toHaveTextContent("Herr Muster");
    expect(field("Subject")).toHaveTextContent("Angebot");
    expect(field("Body")).toHaveTextContent("");
    expect(screen.getByRole("img", { name: "Logo" })).toHaveAttribute(
      "src",
      "data:image/png;base64,eA==",
    );
    await menu("Letter");
    expect(entry("CTT 110×230 Two Windows")).toHaveAttribute("aria-checked", "true");
    expect(entry("Page number: 1/2")).toBeDefined();
    await userEvent.keyboard("{Escape}");
  });

  it("says so before saving over a Template of the same name", async () => {
    const { unmount } = await renderApp();
    await type("Subject", "One");
    await saveTemplate("Mine");
    await type("Subject", " Two");

    await menu("Templates", "Save as Template…");
    const dialog = await screen.findByRole("dialog", { name: "Save as Template" });
    await userEvent.fill(within(dialog).getByLabelText("Name"), " Mine ");
    expect(dialog).toHaveTextContent("A Template of this name exists and will be replaced.");
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    // The dialog keeps the name, like the Export dialog keeps the file name.
    await menu("Templates", "Save as Template…");
    await userEvent.click(await screen.findByRole("button", { name: "Replace" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    unmount();
    await renderApp();
    await menu("Templates", "Mine");
    expect(field("Subject")).toHaveTextContent("One Two");
  });

  it("starts without saved Templates when storage fails, and says so when saving fails", async () => {
    const blocked = () => {
      throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
    };
    vi.spyOn(IDBObjectStore.prototype, "getAllKeys").mockImplementation(blocked);
    vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(blocked);
    await renderApp();

    await menu("Templates", "Save as Template…");
    const dialog = await screen.findByRole("dialog", { name: "Save as Template" });
    await userEvent.fill(within(dialog).getByLabelText("Name"), "Mine");
    await userEvent.keyboard("{Enter}");
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Error: The quota has been exceeded.",
    );
    expect(dialog).toBeInTheDocument();
  });

  it("deletes a saved Template, for good", async () => {
    const { unmount } = await renderApp();
    await menu("Templates");
    expect(entry("Delete")).toHaveAttribute("data-disabled");
    // Greyed out, and the pointer says no.
    expect(getComputedStyle(entry("Delete")!)).toMatchObject({
      opacity: "0.5",
      cursor: "not-allowed",
    });
    await userEvent.keyboard("{Escape}");
    await type("Subject", "One");
    await saveTemplate("Mine");

    await menu("Templates", "Delete");
    // "Mine" is also the entry that applies it: pick the one in the submenu, the last menu open.
    const submenu = await vi.waitFor(() => [...screen.getAllByRole("menu")].at(-1)!);
    await userEvent.click(await within(submenu).findByRole("menuitem", { name: "Mine" }));
    await menu("Templates");
    await vi.waitFor(() => expect(entry("Mine")).toBeUndefined());
    await userEvent.keyboard("{Escape}");
    unmount();
    await renderApp();
    await menu("Templates");
    expect(entry("Mine")).toBeUndefined();
    expect(entry("Delete")).toHaveAttribute("data-disabled");
  });

  it("switches the Interface language and remembers the choice, but not in the Fields", async () => {
    await renderApp();
    await type("Body", "Hello");
    await userEvent.click(screen.getByRole("combobox", { name: "Language" }));
    await userEvent.click(screen.getByRole("option", { name: "Deutsch" }));

    expect(await screen.findByRole("menuitem", { name: "Datei" })).toBeInTheDocument();
    expect(field("Text")).toHaveTextContent("Hello");
    expect(document.documentElement.lang).toBe("de");
    expect(localStorage.getItem("language")).toBe("de");
  });

  it("switches the theme and remembers the choice", async () => {
    await renderApp();
    const theme = screen.getByRole("group", { name: "Theme" });
    expect(within(theme).getByRole("button", { name: "System" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await userEvent.click(within(theme).getByRole("button", { name: "Dark" }));
    expect(within(theme).getByRole("button", { name: "Dark" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(within(theme).getByRole("button", { name: "System" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    expect(document.documentElement).toHaveClass("dark");
    expect(localStorage.getItem("theme")).toBe("dark");

    await userEvent.click(within(theme).getByRole("button", { name: "Light" }));
    expect(document.documentElement).not.toHaveClass("dark");
    expect(localStorage.getItem("theme")).toBe("light");
  });
});
