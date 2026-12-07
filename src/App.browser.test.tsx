import { vi } from "vitest";

vi.mock("@/features/letter/render", () => ({
  renderLetterToBytes: vi.fn().mockResolvedValue(new Uint8Array([1])),
}));

import { act, render, screen, waitFor, within } from "@testing-library/react";
import { userEvent } from "vitest/browser";
import { afterEach, beforeEach, describe, expect, it, type MockInstance } from "vitest";
import { clear, del, get, keys, set } from "idb-keyval";
import i18n from "i18next";
import { renderLetterToBytes } from "@/features/letter/render";
import { toast } from "@yusufceng1z/ding-react";
import App from "./App";
import { AppToaster } from "@/components/app-toaster";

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
  const result = render(
    <>
      <App />
      <AppToaster />
    </>,
  );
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

// Ding also repeats a toast in its live regions: look in the toasts themselves.
const toasts = () => document.querySelector(".tst-viewport")!;
const toastShows = (text: string) => waitFor(() => expect(toasts()).toHaveTextContent(text));

/** Picks a saved Template in the Delete submenu, the last menu open. */
async function deleteTemplate(name: string) {
  await menu("Templates", "Delete");
  // The name is also the entry that applies it: pick the one in the submenu.
  const submenu = await vi.waitFor(() => [...screen.getAllByRole("menu")].at(-1)!);
  await userEvent.click(await within(submenu).findByRole("menuitem", { name }));
}

/** Saves the letter as a Template under this name. */
async function saveTemplate(name: string) {
  await menu("Templates", "Save as Template…");
  const dialog = await screen.findByRole("dialog", { name: "Save as Template" });
  await userEvent.fill(within(dialog).getByLabelText("Name"), name);
  await userEvent.keyboard("{Enter}");
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
}

describe("App", () => {
  let revoke: MockInstance;
  let download: MockInstance;

  beforeEach(async () => {
    vi.clearAllMocks();
    // A held toast of the last test would cover the menus.
    toast.dismiss(undefined, { immediate: true });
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
    expect(await within(dialog).findByText("1 KB")).toBeInTheDocument();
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
    expect(entry("US #10 Window")).toHaveAttribute("aria-checked", "true");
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

  it("hides the Dictation button from the View menu, and over the Preview", async () => {
    await renderApp();
    const button = () => screen.queryByRole("button", { name: "Dictate" });
    await waitFor(() => expect(button()).toBeInTheDocument());

    await menu("View", "Show Dictation button");
    expect(button()).not.toBeInTheDocument();
    await menu("View", "Show Dictation button");
    expect(button()).toBeInTheDocument();

    await userEvent.click(screen.getByRole("tab", { name: "Preview" }));
    await waitFor(() => expect(button()).not.toBeInTheDocument());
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

  it("sets the letter in a Built-in font, keeps it, and goes back to Inter", async () => {
    const { unmount } = await renderApp();
    await menu("Font", "Fraunces");
    await shownFont("Fraunces");
    expect(screen.getByTestId("paper").style.fontFamily).toContain("Letter font");
    await exportPdf();
    expect(lastDoc().font).toEqual({ name: "Fraunces" });

    unmount();
    await renderApp();
    await shownFont("Fraunces");

    await menu("Font", "Inter");
    await shownFont("Inter");
    expect(screen.getByTestId("paper").style.fontFamily).not.toContain("Letter font");
  });

  it("keeps a Letter font for each Draft, and starts a new letter in the one that showed", async () => {
    await renderApp();
    await type("Subject", "Eins");
    await menu("Font", "Fraunces");
    await userEvent.click(screen.getByRole("button", { name: "New letter" }));
    await shownFont("Fraunces");
    await menu("Font", "Tinos");
    await userEvent.click(screen.getByRole("tab", { name: "Eins" }));
    await shownFont("Fraunces");
  });

  it("lists every Built-in font in its own face, under a menu of its own", async () => {
    await renderApp();
    await menu("Font");
    for (const name of ["Inter", "Roboto", "Arimo", "Fraunces", "Tinos"]) {
      expect(getComputedStyle(entry(name)!).fontFamily).toMatch(new RegExp(`^"?${name}"?,`));
      await vi.waitFor(() => expect(loaded(name)).toBe(true));
    }
  });

  it("keeps a Draft's Letter font that fails to load just this once", async () => {
    await set("drafts", { ids: ["a"], active: "a" });
    await set("draft:a", { fields: {}, logo: null, pageNumber: null, font: "Fraunces" });
    vi.spyOn(FontFace.prototype, "load").mockRejectedValueOnce(new Error("offline"));
    await renderApp();
    await shownFont("Inter");
    await type("Subject", "x");
    await vi.waitFor(async () =>
      expect(await get("draft:a")).toMatchObject({ fields: { subject: "x" }, font: "Fraunces" }),
    );
  });

  it("sets a Draft saved before Drafts held a font in the app's old Letter font, for good", async () => {
    await set("letter-font", { name: "Fraunces" });
    await set("drafts", { ids: ["a"], active: "a" });
    const fields = { returnAddress: "", address: "", infoBlock: "", subject: "Alt", body: "" };
    await set("draft:a", { fields, logo: null, pageNumber: null });
    await renderApp();
    await shownFont("Fraunces");
    await vi.waitFor(async () => expect(await get("draft:a")).toMatchObject({ font: "Fraunces" }));
  });

  it("sets the letter in the newest font, though an older one finishes loading after it", async () => {
    await renderApp();
    let release!: () => void;
    const slow = new Promise<void>((done) => (release = done));
    const load = Object.getOwnPropertyDescriptor(FontFace.prototype, "load")!.value as (
      this: FontFace,
    ) => Promise<FontFace>;
    vi.spyOn(FontFace.prototype, "load").mockImplementation(async function (this: FontFace) {
      if (this.family.replaceAll('"', "") === "Letter font") await slow;
      return load.call(this);
    });
    await menu("Font", "Fraunces");
    await menu("Font", "Inter");
    await shownFont("Inter");
    release();
    await new Promise((done) => setTimeout(done, 100));
    await shownFont("Inter");
    expect(screen.getByTestId("paper").style.fontFamily).not.toContain("Letter font");
  });

  it("falls back to Inter and forgets a stored font that is not a Built-in font", async () => {
    await set("letter-font", { name: "Gone" });
    await renderApp();
    await shownFont("Inter");
    // Forgotten too, so an old uploaded font's bytes do not stay in the browser.
    await vi.waitFor(async () => expect(await get("letter-font")).toBeUndefined());
  });

  it("applies the Built-in Template in the Interface language, keeping the Address", async () => {
    await renderApp();
    await type("Address", "Herr Muster");
    await userEvent.click(screen.getByRole("combobox", { name: "Language" }));
    await userEvent.click(screen.getByRole("option", { name: "Deutsch" }));

    await menu("Vorlagen", "Kündigung");
    expect(field("Betreff")).toHaveTextContent("Kündigung meines Vertrags Nr. [Vertragsnummer]");
    expect(field("Text")).toMatchTextContent(/^Sehr geehrte Damen und Herren,/);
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
    expect(field("Body")).toMatchTextContent(/^Dear Sir or Madam,/);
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

  it("brings back a Template's Letter font, Inter too, and leaves it for one saved without", async () => {
    await set("template:Old", { fields: { subject: "Alt" } });
    await renderApp();
    await saveTemplate("Plain");
    await menu("Font", "Fraunces");
    await saveTemplate("Serif");

    await menu("Templates", "Plain");
    await shownFont("Inter");
    await menu("Templates", "Serif");
    await shownFont("Fraunces");
    await menu("Templates", "Old");
    await shownFont("Fraunces");
  });

  it("asks before a Template without a Logo takes the writer's Logo away", async () => {
    await renderApp();
    await saveTemplate("Leer");
    nextFile(new File(["x"], "a.png", { type: "image/png" }));
    await userEvent.click(screen.getByRole("button", { name: "Choose logo" }));
    await screen.findByRole("img", { name: "Logo" });
    await menu("Templates", "Leer");
    const dialog = await screen.findByRole("dialog", { name: "Replace your text?" });
    expect(dialog).toHaveTextContent("This replaces what you typed in: Letterhead");
  });

  it("asks before saving over a Template of the same name, whatever its capitals", async () => {
    const { unmount } = await renderApp();
    await type("Subject", "One");
    await saveTemplate("Mine");
    await type("Subject", " Two");

    await menu("Templates", "Save as Template…");
    let dialog = await screen.findByRole("dialog", { name: "Save as Template" });
    // A blank name saves nothing.
    await userEvent.fill(within(dialog).getByLabelText("Name"), " ");
    await userEvent.keyboard("{Enter}");
    await userEvent.fill(within(dialog).getByLabelText("Name"), " mine ");
    await userEvent.keyboard("{Enter}");
    dialog = await screen.findByRole("dialog", { name: "Replace “Mine”?" });
    // The focus stays put: a screen reader hears the question all the same.
    expect(within(dialog).getByRole("alert")).toHaveTextContent("Replace “Mine”?");
    // Cancel and Escape go back to the name, which the dialog keeps.
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    dialog = await screen.findByRole("dialog", { name: "Save as Template" });
    expect(within(dialog).getByLabelText("Name")).toHaveValue(" mine ");
    expect(await get("template:Mine")).toMatchObject({ fields: { subject: "One" } });
    await userEvent.click(within(dialog).getByLabelText("Name"));
    await userEvent.keyboard("{Enter}");
    await screen.findByRole("dialog", { name: "Replace “Mine”?" });
    await userEvent.keyboard("{Escape}");
    dialog = await screen.findByRole("dialog", { name: "Save as Template" });
    // Cancel at the name closes the dialog.
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await menu("Templates", "Save as Template…");
    dialog = await screen.findByRole("dialog", { name: "Save as Template" });

    // A second Enter replaces: the focus stays on the button, now Replace.
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    await screen.findByRole("dialog", { name: "Replace “Mine”?" });
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await toastShows("Template “mine” replaced");

    unmount();
    await renderApp();
    await menu("Templates");
    await vi.waitFor(() => expect(entry("Mine")).toBeUndefined());
    await menu("mine");
    expect(field("Subject")).toHaveTextContent("One Two");

    // The next save starts at the name again.
    await menu("Templates", "Save as Template…");
    await screen.findByRole("dialog", { name: "Save as Template" });
  });

  it("says so when a Template cannot be saved, and keeps the dialog open", async () => {
    await renderApp();
    vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(() => {
      throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
    });

    await menu("Templates", "Save as Template…");
    const dialog = await screen.findByRole("dialog", { name: "Save as Template" });
    await userEvent.fill(within(dialog).getByLabelText("Name"), "Mine");
    await userEvent.keyboard("{Enter}");
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Error: The quota has been exceeded.",
    );
  });

  it("asks before saving over a Template another tab saved", async () => {
    await renderApp();
    await set("template:Mine", { fields: {} });
    // Saved before names ignored capitals, and listed first.
    await set("template:MINE", { fields: {} });

    await menu("Templates", "Save as Template…");
    const dialog = await screen.findByRole("dialog", { name: "Save as Template" });
    await userEvent.fill(within(dialog).getByLabelText("Name"), "Mine");
    await userEvent.keyboard("{Enter}");
    await screen.findByRole("dialog", { name: "Replace “Mine”?" });
  });

  it("keeps every Draft in its own tab across a reload, and deletes a closed one for good", async () => {
    nextFile(new File(["x"], "a.png", { type: "image/png" }));
    const { unmount } = await renderApp();
    await userEvent.click(screen.getByRole("button", { name: "Choose logo" }));
    await screen.findByRole("img", { name: "Logo" });
    await menu("Letter", "CTT 110×230 Two Windows");
    await menu("Letter", "Page number: None", "1/2");
    await type("Subject", "Angebot");
    expect(await screen.findByText("Saving…")).toBeInTheDocument();
    expect(await screen.findByText("Saved")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Angebot" })).toHaveAttribute("aria-selected", "true");

    // A new letter opens beside the first, empty and under the Interface language's Standard.
    await userEvent.click(screen.getByRole("button", { name: "New letter" }));
    expect(screen.getByRole("tab", { name: "New letter" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await waitFor(() => expect(field("Subject")).toHaveTextContent(""));
    expect(screen.queryByRole("img", { name: "Logo" })).not.toBeInTheDocument();
    expect(screen.queryByText("Saved")).not.toBeInTheDocument();
    await type("Subject", "Mahnung");

    unmount();
    await renderApp();
    const tabs = within(screen.getByRole("tablist", { name: "Letters" })).getAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent)).toEqual(["Angebot", "Mahnung"]);
    expect(field("Subject")).toHaveTextContent("Mahnung");
    await menu("Letter");
    expect(entry("US #10 Window")).toHaveAttribute("aria-checked", "true");
    await userEvent.keyboard("{Escape}");

    await userEvent.click(screen.getByRole("tab", { name: "Angebot" }));
    await waitFor(() => expect(field("Subject")).toHaveTextContent("Angebot"));
    expect(screen.getByRole("img", { name: "Logo" })).toBeInTheDocument();
    expect(entry("Page number: 1/2")).toBeUndefined();
    await menu("Letter");
    expect(entry("CTT 110×230 Two Windows")).toHaveAttribute("aria-checked", "true");
    await userEvent.keyboard("{Escape}");

    // Cancel and Escape both keep the Draft.
    await userEvent.click(screen.getByRole("button", { name: "Close Mahnung" }));
    await userEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await userEvent.click(screen.getByRole("button", { name: "Close Mahnung" }));
    await screen.findByRole("dialog");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByRole("tab", { name: "Mahnung" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Close Mahnung" }));
    const dialog = await screen.findByRole("dialog", { name: "Delete this letter?" });
    expect(dialog).toHaveTextContent("“Mahnung” and everything in it is deleted for good.");
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete" }));
    expect(screen.queryByRole("tab", { name: "Mahnung" })).not.toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    unmount();
    await renderApp();
    expect(screen.queryByRole("tab", { name: "Mahnung" })).not.toBeInTheDocument();
    expect(field("Subject")).toHaveTextContent("Angebot");
  });

  it("closes an empty Draft without asking, shows a neighbour, and always keeps one open", async () => {
    await renderApp();
    const letters = () =>
      within(screen.getByRole("tablist", { name: "Letters" })).getAllByRole("tab");
    const closeButtons = () => screen.getAllByRole("button", { name: "Close New letter" });
    await menu("File", "New letter");
    await userEvent.click(screen.getByRole("button", { name: "New letter" }));
    expect(letters()).toHaveLength(3);

    // Closing the last tab, which shows, shows the one before it.
    await userEvent.click(closeButtons()[2]!);
    expect(letters()).toHaveLength(2);
    expect(letters()[1]).toHaveAttribute("aria-selected", "true");

    // Closing the first, which shows, shows the one after it.
    await userEvent.click(letters()[0]!);
    await userEvent.click(closeButtons()[0]!);
    expect(letters()).toHaveLength(1);
    expect(letters()[0]).toHaveAttribute("aria-selected", "true");

    await type("Subject", "Kündigung");
    await userEvent.click(screen.getByRole("button", { name: "Close Kündigung" }));
    await userEvent.click(await screen.findByRole("button", { name: "Delete" }));
    await waitFor(() => expect(field("Subject")).toHaveTextContent(""));
    expect(letters().map((tab) => tab.textContent)).toEqual(["New letter"]);
  });

  it("opens the single Draft of brief 0.2 as the first tab", async () => {
    const fields = { returnAddress: "", address: "", infoBlock: "", subject: "Alt", body: "" };
    await set("draft", { fields, logo: null, standardId: "din-5008-b", pageNumber: null });
    const { unmount } = await renderApp();
    expect(screen.getByRole("tab", { name: "Alt" })).toHaveAttribute("aria-selected", "true");
    expect(field("Subject")).toHaveTextContent("Alt");

    // Still there on the next start, untouched in between.
    unmount();
    await renderApp();
    expect(field("Subject")).toHaveTextContent("Alt");
  });

  it("still opens the single Draft of brief 0.2 when it cannot be written under its new key", async () => {
    await set("draft", { fields: { subject: "Alt" }, logo: null, pageNumber: null });
    vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(() => {
      throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
    });
    await renderApp();
    expect(field("Subject")).toHaveTextContent("Alt");
  });

  it("says Not saved when the tab list cannot be kept, though the letter itself was", async () => {
    // The real put, taken before the spy replaces it, for every key but the tab list.
    const put = Object.getOwnPropertyDescriptor(IDBObjectStore.prototype, "put")!
      .value as IDBObjectStore["put"];
    vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(function (
      this: IDBObjectStore,
      value: unknown,
      key?: IDBValidKey,
    ) {
      if (key === "drafts")
        throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
      return put.call(this, value, key);
    });
    await renderApp();
    await type("Subject", "x");
    expect(await screen.findByText("Not saved")).toBeInTheDocument();
  });

  it("keeps a tab closed while a save of another Draft still waits", async () => {
    const { unmount } = await renderApp();
    await userEvent.click(screen.getByRole("button", { name: "New letter" }));
    await type("Subject", "Bleibt");
    await userEvent.click(screen.getByRole("button", { name: "Close New letter" }));
    await new Promise((done) => setTimeout(done, 700));
    unmount();
    await renderApp();
    const tabs = within(screen.getByRole("tablist", { name: "Letters" })).getAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent)).toEqual(["Bleibt"]);
  });

  it("opens a Draft that was never written as an empty letter", async () => {
    await set("drafts", { ids: ["a", "b"], active: "b" });
    // Saved before it had a Subject at all, so it too is named a new letter.
    await set("draft:a", { fields: { body: "Da" }, logo: null, pageNumber: null });
    await renderApp();
    const tabs = screen.getAllByRole("tab", { name: "New letter" });
    expect(tabs.map((tab) => tab.getAttribute("aria-selected"))).toEqual(["false", "true"]);
    expect(field("Body")).toHaveTextContent("");

    // Untouched, so no status, not even once the save delay has passed.
    await new Promise((done) => setTimeout(done, 700));
    expect(screen.queryByText(/^Sav/)).not.toBeInTheDocument();
  });

  it("goes back to the Editor when the writer switches Drafts while the Preview shows", async () => {
    await renderApp();
    // Switched away while the save still waits, so it ends after the switch.
    await type("Subject", "Eins");
    await screen.findByText("Saving…");
    await userEvent.click(screen.getByRole("button", { name: "New letter" }));
    await userEvent.click(screen.getByRole("tab", { name: "Preview" }));
    await screen.findAllByTestId("preview-page");
    await userEvent.click(screen.getByRole("tab", { name: "Eins" }));
    await waitFor(() => expect(field("Subject")).toHaveTextContent("Eins"));
    expect(screen.getByRole("tab", { name: "Editor" })).toHaveAttribute("aria-selected", "true");
    // No status until this Draft is changed again, though it was saved before.
    expect(screen.queryByText("Saved")).not.toBeInTheDocument();
  });

  it("starts empty and without saved Templates when storage fails, and says so when saving fails", async () => {
    const blocked = () => {
      throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
    };
    vi.spyOn(IDBObjectStore.prototype, "get").mockImplementation(blocked);
    vi.spyOn(IDBObjectStore.prototype, "getAllKeys").mockImplementation(blocked);
    vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(blocked);
    vi.spyOn(IDBObjectStore.prototype, "delete").mockImplementation(blocked);
    await renderApp();

    await menu("Templates", "Save as Template…");
    const dialog = await screen.findByRole("dialog", { name: "Save as Template" });
    await userEvent.fill(within(dialog).getByLabelText("Name"), "Mine");
    await userEvent.keyboard("{Enter}");
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Error: The quota has been exceeded.",
    );
    expect(dialog).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await type("Subject", "x");
    expect(await screen.findByText("Not saved")).toBeInTheDocument();

    // Opening and closing Drafts still works, only nothing outlasts a reload.
    await userEvent.click(screen.getByRole("button", { name: "New letter" }));
    await userEvent.click(screen.getByRole("button", { name: "Close New letter" }));
    expect(screen.getByRole("tab", { name: "x" })).toHaveAttribute("aria-selected", "true");
    await toastShows("Your letter can’t be kept in this browser");
  });

  it("says a Template is saved, and brings a deleted one back on Undo", async () => {
    await renderApp();
    await type("Subject", "One");
    await saveTemplate("Mine");
    await toastShows("Template “Mine” saved");

    await deleteTemplate("Mine");
    await toastShows("Template “Mine” deleted");
    await userEvent.click(within(toasts() as HTMLElement).getByRole("button", { name: "Undo" }));

    await type("Subject", " Two");
    await menu("Templates", "Mine");
    await userEvent.click(await screen.findByRole("button", { name: "Replace" }));
    await waitFor(() => expect(field("Subject").textContent).toBe("One"));
  });

  it("says so when Undo cannot bring a deleted Template back", async () => {
    await renderApp();
    await saveTemplate("Mine");
    await deleteTemplate("Mine");
    await toastShows("Template “Mine” deleted");
    vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(() => {
      throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
    });

    await userEvent.click(within(toasts() as HTMLElement).getByRole("button", { name: "Undo" }));
    await toastShows("The Template couldn’t be brought back");
  });

  it("offers no Undo for a Template another tab deleted first", async () => {
    await renderApp();
    await saveTemplate("Mine");
    await del("template:Mine");

    await deleteTemplate("Mine");
    await toastShows("This Template no longer exists");
    expect(within(toasts() as HTMLElement).queryByRole("button", { name: "Undo" })).toBeNull();
  });

  it("says so when a Template cannot be deleted", async () => {
    await renderApp();
    await saveTemplate("Mine");
    vi.spyOn(IDBObjectStore.prototype, "delete").mockImplementation(() => {
      throw new DOMException("The database is closed.", "InvalidStateError");
    });

    await deleteTemplate("Mine");
    await toastShows("The Template couldn’t be deleted");
  });

  it("says so when a saved Template is gone, and drops it from the menu", async () => {
    await renderApp();
    await saveTemplate("Mine");
    // Deleted in another tab.
    await del("template:Mine");

    await menu("Templates", "Mine");
    await toastShows("This Template no longer exists");
    await menu("Templates");
    await vi.waitFor(() => expect(entry("Mine")).toBeUndefined());
    await userEvent.keyboard("{Escape}");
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

    await deleteTemplate("Mine");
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

  it("starts a new letter under the Interface language's Standard, which only an empty one follows", async () => {
    /** Checks that the Letter menu, under this name, ticks this Standard. */
    const shownStandard = async (letterMenu: string, standard: string) => {
      await menu(letterMenu);
      await vi.waitFor(() => expect(entry(standard)).toHaveAttribute("aria-checked", "true"));
      await userEvent.keyboard("{Escape}");
    };
    const switchTo = async (label: string, language: string) => {
      await userEvent.click(screen.getByRole("combobox", { name: label }));
      await userEvent.click(screen.getByRole("option", { name: language }));
    };
    const { unmount } = await renderApp();
    await shownStandard("Letter", "US #10 Window");

    await switchTo("Language", "Deutsch");
    await shownStandard("Brief", "DIN 5008 Form B");

    await type("Betreff", "Angebot");
    await switchTo("Sprache", "Nederlands");
    await shownStandard("Brief", "DIN 5008 Form B");

    await userEvent.click(screen.getByRole("button", { name: "Nieuwe brief" }));
    await shownStandard("Brief", "NEN 1026 Window Left");

    // An empty Draft in another tab follows too, and a reload keeps it there.
    await userEvent.click(screen.getByRole("tab", { name: "Angebot" }));
    await switchTo("Taal", "English");
    await shownStandard("Letter", "DIN 5008 Form B");
    unmount();
    await renderApp();
    await userEvent.click(screen.getByRole("tab", { name: "New letter" }));
    await shownStandard("Letter", "US #10 Window");
  });

  it("keeps a closed Draft deleted when the Interface language changes", async () => {
    await renderApp();
    await userEvent.click(screen.getByRole("button", { name: "New letter" }));
    await userEvent.click(screen.getAllByRole("button", { name: "Close New letter" })[0]!);
    await userEvent.click(screen.getByRole("combobox", { name: "Language" }));
    await userEvent.click(screen.getByRole("option", { name: "Deutsch" }));
    await menu("Brief");
    await vi.waitFor(() =>
      expect(entry("DIN 5008 Form B")).toHaveAttribute("aria-checked", "true"),
    );
    const drafts = (await keys<string>()).filter((key) => key.startsWith("draft:"));
    expect(drafts).toHaveLength(1);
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
