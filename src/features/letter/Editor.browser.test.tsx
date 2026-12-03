import { createRef, useState } from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import { userEvent } from "vitest/browser";
import { describe, expect, it, vi } from "vitest";
import { getDocument } from "pdfjs-dist";
import { CTT_DL_WINDOW } from "@/lib/standards/ctt";
import { DIN_5008_B } from "@/lib/standards/din5008";
import { pageDimensions } from "@/lib/standards/page";
import "@/lib/pdf/preview"; // sets the pdf.js worker
import { Editor, type EditableField } from "./Editor";
import { PX_PER_MM } from "@/lib/standards/units";
import { measureLayout } from "./measure";
import { bodyGaps, lineHeightMm } from "./page-breaks";
import { renderLetterToBytes } from "./render";
import type { PageNumberFormat } from "@/lib/standards/page-number";
import type { LetterStandard } from "@/lib/standards/types";
import type { LetterContent } from "./types";

const standard = DIN_5008_B;
const PAGE_HEIGHT = pageDimensions(standard).height;
const PT_TO_MM = 25.4 / 72;

const empty: LetterContent = {
  returnAddress: "",
  address: "",
  infoBlock: "",
  subject: "",
  body: "",
  date: "",
  logo: null,
};

function Harness({
  initial,
  onLogo = () => {},
  showGuides = true,
  standard: shown = standard,
  pageNumber = null,
}: {
  initial: Partial<LetterContent>;
  onLogo?: (file: File) => void;
  showGuides?: boolean;
  standard?: LetterStandard;
  pageNumber?: PageNumberFormat | null;
}) {
  const [content, setContent] = useState({ ...empty, ...initial });
  return (
    <Editor
      standard={shown}
      content={content}
      onChange={(field: EditableField, value) => setContent((c) => ({ ...c, [field]: value }))}
      onLogo={onLogo}
      hasLetterFont={false}
      showGuides={showGuides}
      pageNumber={pageNumber}
      paperRef={paper}
    />
  );
}
const paper = createRef<HTMLDivElement>();

const measure = () => measureLayout(paper.current!, PAGE_HEIGHT);

/** The PDF's text lines per page: their text and baseline in mm. */
async function pdfLines(bytes: Uint8Array) {
  const pdf = await getDocument({ data: bytes }).promise;
  const pages: Array<Array<{ text: string; baseline: number }>> = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const page = await pdf.getPage(n);
    const lines = new Map<number, string>();
    for (const item of (await page.getTextContent()).items) {
      if (!("str" in item)) continue;
      const baseline = Math.round((page.view[3]! - item.transform[5]) * PT_TO_MM * 10) / 10;
      lines.set(baseline, (lines.get(baseline) ?? "") + item.str);
    }
    pages.push([...lines].map(([baseline, text]) => ({ text: text.trimEnd(), baseline })));
  }
  return pages;
}

/** Selects a Field's whole text, so typing replaces it (Ctrl+A is Cmd+A on macOS). */
async function selectAll(field: HTMLElement) {
  await userEvent.click(field);
  getSelection()!.selectAllChildren(field);
}

/** Puts the caret at the end of a Field. */
async function caretToEnd(field: HTMLElement) {
  await selectAll(field);
  getSelection()!.collapseToEnd();
}

// Chrome snaps text to whole pixels, and Inter's glyph box is taller than the 12 pt line, so a
// measured line may sit up to one pixel (0.26 mm) off.
const ONE_PIXEL = 0.27; // mm

const words = (n: number) => Array.from({ length: n }, (_, i) => `Wort${i}`).join(" ");

describe("Editor", () => {
  it("prints every line where the Editor broke it", async () => {
    const body = `Sehr geehrte Damen und Herren,\n\n${words(60)}`;
    render(<Harness initial={{ address: "Herr Max Muster", subject: "Angebot", body }} />);
    await waitFor(() =>
      expect(screen.getByRole("textbox", { name: "Body" })).toHaveTextContent("Wort59"),
    );

    const layout = measure();
    const bodyLines = layout[0]!.filter((l) => l.y >= standard.zones.body.y - 1);
    // The paragraph wraps in the Editor, and no word is lost or doubled between lines.
    expect(bodyLines.length).toBeGreaterThan(3);
    expect(bodyLines.map((l) => l.runs[0]!.text).join(" ")).toBe(body.replace(/\n+/g, " "));
    // Consecutive lines sit one line height apart, with the blank line kept as a gap.
    expect(bodyLines[1]!.y - bodyLines[0]!.y).toBeCloseTo(2 * lineHeightMm(standard), 1);
    expect(layout[0]!.find((l) => l.runs[0]!.text === "Angebot")!.runs[0]!.bold).toBe(true);

    const pdf = await pdfLines(
      await renderLetterToBytes({ standard, layout, logo: null, font: null, pageNumber: null }),
    );
    for (const line of layout[0]!) {
      const printed = pdf[0]!.find((p) => p.text === line.runs[0]!.text);
      expect(printed, line.runs[0]!.text).toBeDefined();
      expect(printed!.baseline).toBeGreaterThan(line.y);
      expect(printed!.baseline).toBeLessThan(line.y + lineHeightMm(standard));
    }
  });

  it("prints nothing for a line that holds only spaces", async () => {
    render(<Harness initial={{ body: "Hallo\n   \nWelt" }} />);
    await waitFor(() =>
      expect(screen.getByRole("textbox", { name: "Body" })).toHaveTextContent("Welt"),
    );
    expect(measure()[0]!.map((l) => l.runs[0]!.text)).toEqual(["Hallo", "Welt"]);
  });

  it("carries the Body over a dotted Page break to the next page's top margin", async () => {
    const body = Array.from({ length: 50 }, (_, i) => `Zeile ${i}`).join("\n");
    render(<Harness initial={{ body }} />);

    await waitFor(() => expect(screen.getAllByTestId("page-break")).toHaveLength(1));
    const layout = measure();
    expect(layout).toHaveLength(2);
    expect(layout[0]!.at(-1)!.y + lineHeightMm(standard)).toBeLessThanOrEqual(
      PAGE_HEIGHT - standard.margins.bottom + 0.1,
    );
    expect(Math.abs(layout[1]![0]!.y - standard.margins.top)).toBeLessThan(ONE_PIXEL);
    expect([...layout[0]!, ...layout[1]!].map((l) => l.runs[0]!.text).join("\n")).toBe(body);
  });

  it("keeps every line in place when a paste runs onto a new page", async () => {
    render(<Harness initial={{}} />);
    await userEvent.click(screen.getByRole("textbox", { name: "Body" }));
    const lines = Array.from({ length: 50 }, (_, i) => `Zeile ${i}`);
    // Pasting past the last page before the Editor has added it must not scroll the page column.
    document.execCommand("insertText", false, lines.join("\n"));

    await waitFor(() => expect(screen.getAllByTestId("page-break")).toHaveLength(1));
    // What Chrome does to bring the caret into view when the paste lands below the last page.
    paper.current!.scrollTop = 40;
    const layout = measure();
    expect(layout.flat().map((l) => l.runs[0]!.text)).toEqual(lines);
    expect(Math.abs(layout[0]![0]!.y - standard.zones.body.y)).toBeLessThan(ONE_PIXEL);
    expect(Math.abs(layout[1]![0]!.y - standard.margins.top)).toBeLessThan(ONE_PIXEL);
  });

  it("keeps a paragraph whole that wraps across a Page break", async () => {
    const body = `${"Zeile\n".repeat(37)}${words(40)}`;
    render(<Harness initial={{ body }} />);
    await waitFor(() => expect(screen.getAllByTestId("page-break")).toHaveLength(1));

    const layout = measure();
    expect(layout[1]!.length).toBeGreaterThan(0);
    expect(
      layout
        .flat()
        .map((l) => l.runs[0]!.text)
        .join(" "),
    ).toBe(body.replace(/\n/g, " "));
  });

  it("adds a page while the writer types past the last line", async () => {
    render(
      <Harness initial={{ body: Array.from({ length: 39 }, (_, i) => `Zeile ${i}`).join("\n") }} />,
    );
    const text = screen.getByRole("textbox", { name: "Body" });
    expect(screen.queryByTestId("page-break")).not.toBeInTheDocument();

    await caretToEnd(text);
    await userEvent.keyboard("{Enter}weiter");

    await waitFor(() => expect(screen.getAllByTestId("page-break")).toHaveLength(1));
    expect(measure()[1]![0]!.runs[0]!.text).toBe("weiter");
  });

  it("numbers every page once the Body runs onto a second one, and drops the numbers again", async () => {
    const lines = Array.from({ length: 50 }, (_, i) => `Zeile ${i}`).join("\n");
    render(<Harness initial={{ body: lines }} pageNumber="total" />);
    await waitFor(() => expect(screen.getAllByTestId("page-number")).toHaveLength(2));

    const numbers = screen.getAllByTestId("page-number");
    expect(numbers.map((n) => n.textContent)).toEqual(["1/2", "2/2"]);
    // Each one sits in its own page's bottom margin, and the measured letter leaves it out.
    const top = paper.current!.getBoundingClientRect().top;
    for (const [i, n] of numbers.entries()) {
      const text = document.createRange();
      text.selectNodeContents(n);
      const y = (text.getBoundingClientRect().top - top) / PX_PER_MM;
      expect(y).toBeGreaterThan((i + 1) * PAGE_HEIGHT - standard.margins.bottom);
      expect(y).toBeLessThan((i + 1) * PAGE_HEIGHT);
    }
    expect(
      measure()
        .flat()
        .map((l) => l.runs[0]!.text),
    ).not.toContain("1/2");

    await selectAll(screen.getByRole("textbox", { name: "Body" }));
    await userEvent.keyboard("kurz");
    await waitFor(() => expect(screen.queryByTestId("page-number")).not.toBeInTheDocument());
  });

  it("keeps a page that holds only blank lines, so the PDF has every page the Editor numbers", async () => {
    render(
      <Harness
        initial={{ body: `${"Zeile\n".repeat(30)}${"\n".repeat(30)}` }}
        pageNumber="total"
      />,
    );
    await waitFor(() => expect(screen.getAllByTestId("page-number")).toHaveLength(2));
    expect(measure()).toHaveLength(2);
  });

  it("marks a fixed Zone red when its Field runs over, and clears it again", async () => {
    render(<Harness initial={{}} />);
    const address = screen.getByRole("textbox", { name: "Address" });

    await userEvent.click(address);
    await userEvent.keyboard("Zeile{Enter}".repeat(12));
    expect(await screen.findByRole("alert")).toHaveTextContent("Too much text for: Address");
    expect(screen.getByTestId("overflow-address")).toBeInTheDocument();

    await selectAll(address);
    await userEvent.keyboard("{Backspace}");
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
  });

  it("marks an overflowing Zone red even with the Guides switched off", async () => {
    render(<Harness initial={{ address: "Zeile\n".repeat(12) }} showGuides={false} />);

    expect(await screen.findByTestId("overflow-address")).toBeInTheDocument();
    expect(screen.queryByTestId("guide-address")).not.toBeInTheDocument();
    expect(screen.queryByTestId("overflow-body")).not.toBeInTheDocument();
  });

  it("keeps the Letter date as its own line below the Info block", async () => {
    render(<Harness initial={{ infoBlock: "Ihr Zeichen: xy", date: "28.11.2026" }} />);
    const date = screen.getByRole("textbox", { name: "Date" });
    await selectAll(date);
    await userEvent.keyboard("01.12.2026");

    const lines = measure()[0]!.filter((l) => l.x >= standard.zones.infoBlock.x - 0.5);
    expect(lines.map((l) => l.runs[0]!.text)).toEqual(["Ihr Zeichen: xy", "01.12.2026"]);
  });

  it("sets the Info block heading at the Return address's size and the rest at the Info block's", () => {
    render(<Harness initial={{ infoBlock: "Muster GmbH\nIhr Zeichen: xy", date: "28.11.2026" }} />);

    const lines = measure()[0]!.filter((l) => l.x >= standard.zones.infoBlock.x - 0.5);
    expect(lines.map((l) => [l.runs[0]!.text, Math.round(l.runs[0]!.fontSize)])).toEqual([
      ["Muster GmbH", standard.zones.returnAddress!.fontSize],
      ["Ihr Zeichen: xy", standard.zones.infoBlock.fontSize],
      ["28.11.2026", standard.zones.infoBlock.fontSize],
    ]);
  });

  it("shows no Return address under a Standard without one, and keeps the Info block heading small", () => {
    render(
      <Harness
        standard={CTT_DL_WINDOW}
        initial={{
          returnAddress: "Muster GmbH · Hauptstr. 1",
          infoBlock: "Muster GmbH\nIhr Zeichen: xy",
        }}
      />,
    );

    expect(screen.queryByRole("textbox", { name: "Return address" })).not.toBeInTheDocument();
    expect(screen.queryByTestId("guide-returnAddress")).not.toBeInTheDocument();
    expect(measure()[0]!.map((l) => [l.runs[0]!.text, Math.round(l.runs[0]!.fontSize)])).toEqual([
      ["Muster GmbH", 8],
      ["Ihr Zeichen: xy", CTT_DL_WINDOW.zones.infoBlock.fontSize],
    ]);
  });

  it("picks a logo by clicking the Letterhead", async () => {
    const onLogo = vi.fn();
    const file = new File(["x"], "logo.png", { type: "image/png" });
    const click = vi.spyOn(HTMLInputElement.prototype, "click").mockImplementation(function (
      this: HTMLInputElement,
    ) {
      const files = new DataTransfer();
      files.items.add(file);
      this.files = files.files;
      this.dispatchEvent(new Event("change"));
    });
    render(<Harness initial={{}} onLogo={onLogo} />);

    await userEvent.click(screen.getByRole("button", { name: "Choose logo" }));
    expect(onLogo).toHaveBeenCalledWith(file);

    // Cancelling the picker changes nothing.
    click.mockImplementation(function (this: HTMLInputElement) {
      this.dispatchEvent(new Event("change"));
    });
    await userEvent.click(screen.getByRole("button", { name: "Choose logo" }));
    expect(onLogo).toHaveBeenCalledTimes(1);
    click.mockRestore();
  });

  it("shows a chosen logo and changes it on a click anywhere in the Letterhead", async () => {
    const logo =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
    const click = vi.spyOn(HTMLInputElement.prototype, "click").mockImplementation(() => {});
    render(<Harness initial={{ logo }} />);
    const image = screen.getByRole("img", { name: "Logo" });
    expect(image).toHaveAttribute("src", logo);
    const button = screen.getByRole("button", { name: "Change logo" });

    // Corner of the Zone, away from the centred button.
    await userEvent.click(button.parentElement!, { position: { x: 2, y: 2 } });
    expect(click).toHaveBeenCalledTimes(1);
    expect((click.mock.contexts[0] as HTMLInputElement).accept).toContain("image/svg+xml");
    click.mockRestore();
  });

  it.each([
    ["returnAddress", "Return address"],
    ["address", "Address"],
    ["infoBlock", "Date"],
    ["subject", "Subject"],
  ] as const)(
    "puts the caret at the end of its Field when the writer clicks below its text in the %s Zone",
    async (zone, label) => {
      // Two lines in the Address, so the caret must jump lines to reach the end; one line elsewhere.
      render(
        <Harness initial={{ returnAddress: "ab", address: "a\nb", date: "ab", subject: "ab" }} />,
      );
      // Bottom-left: below the text, but left of where it ends.
      const box = screen.getByTestId(`zone-${zone}`).getBoundingClientRect();
      await userEvent.click(screen.getByTestId(`zone-${zone}`), {
        position: { x: 2, y: box.height - 2 },
      });
      await userEvent.keyboard("X");
      expect(screen.getByRole("textbox", { name: label })).toHaveTextContent(/^a\s?bX$/);
    },
  );

  it("focuses the Info block, not the Letter date, when the writer clicks the top of its Zone", async () => {
    render(<Harness initial={{ infoBlock: "Ihr Zeichen", date: "28.11.2026" }} />);
    await userEvent.click(screen.getByTestId("zone-infoBlock"), { position: { x: 2, y: 2 } });
    expect(screen.getByRole("textbox", { name: "Info block" })).toHaveFocus();
  });

  /** Clicks the paper at a point given in mm from its top-left corner. */
  async function clickPaper(x: number, y: number) {
    // The paper is taller than the test frame, so bring the point into view first.
    scrollTo(0, paper.current!.offsetTop + y * PX_PER_MM - 100);
    await userEvent.click(paper.current!, { position: { x: x * PX_PER_MM, y: y * PX_PER_MM } });
  }
  const { body } = standard.zones;

  it("puts the caret at the end of the Body when the writer clicks below its text", async () => {
    render(<Harness initial={{ body: "Hallo" }} />);
    await clickPaper(body.x + 100, PAGE_HEIGHT - standard.margins.bottom - 5);
    await userEvent.keyboard("X");
    expect(screen.getByRole("textbox", { name: "Body" })).toHaveTextContent(/^HalloX$/);
  });

  it("puts the caret at the end of the Body when the writer clicks just above the bottom margin", async () => {
    render(<Harness initial={{ body: "Hallo" }} />);
    // The last whole line ends a little above the bottom margin; the strip between still counts.
    const lastLineEnd = body.y + bodyGaps(standard, 1)[0]!.start;
    await clickPaper(body.x + 100, (lastLineEnd + PAGE_HEIGHT - standard.margins.bottom) / 2);
    await userEvent.keyboard("X");
    expect(screen.getByRole("textbox", { name: "Body" })).toHaveTextContent(/^HalloX$/);
  });

  it("puts the caret on the nearest Body line when the writer clicks into a Page break", async () => {
    const lines = Array.from({ length: 50 }, (_, i) => `Zeile ${i}`);
    render(<Harness initial={{ body: lines.join("\n") }} />);
    await waitFor(() => expect(screen.getAllByTestId("page-break")).toHaveLength(1));
    const [first, second] = measure();
    const last = first!.at(-1)!;

    await clickPaper(body.x + 100, last.y + lineHeightMm(standard) + 2);
    await userEvent.keyboard("X");
    await clickPaper(body.x + 100, PAGE_HEIGHT + standard.margins.top - 2);
    await userEvent.keyboard("Y");

    const printed = measure()
      .flat()
      .map((l) => l.runs[0]!.text);
    expect(printed).toContain(`${last.runs[0]!.text}X`);
    expect(printed).toContain(`${second![0]!.runs[0]!.text}Y`);
  });

  it("keeps the focus where it is when the writer clicks outside every Zone", async () => {
    render(<Harness initial={{}} />);
    const address = screen.getByRole("textbox", { name: "Address" });
    await userEvent.click(address);

    await clickPaper(5, 160); // left margin
    await clickPaper(body.x + 10, 5); // top margin, above the Body
    await clickPaper(body.x + 100, PAGE_HEIGHT - 5); // bottom margin of the last page
    expect(address).toHaveFocus();
  });

  it("writes text that changes from outside, such as a loaded snippet, into the Field", async () => {
    const { rerender } = render(
      <Editor
        standard={standard}
        content={{ ...empty, subject: "alt" }}
        onChange={() => {}}
        onLogo={() => {}}
        hasLetterFont
        showGuides={false}
        pageNumber={null}
        paperRef={paper}
      />,
    );
    await act(async () =>
      rerender(
        <Editor
          standard={standard}
          content={{ ...empty, subject: "neu" }}
          onChange={() => {}}
          onLogo={() => {}}
          hasLetterFont
          showGuides={false}
          pageNumber={null}
          paperRef={paper}
        />,
      ),
    );
    expect(screen.getByRole("textbox", { name: "Subject" })).toHaveTextContent("neu");
    expect(screen.queryByTestId("guide-address")).not.toBeInTheDocument();
    expect(paper.current!.style.fontFamily).toContain("Letter font");
  });
});
