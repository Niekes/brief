import { PX_PER_MM } from "@/lib/standards/units";
import type { LetterLayout, Line } from "./types";

interface RawLine {
  top: number;
  left: number;
  height: number;
  text: string;
}

/** Groups a Field's characters into the lines the browser actually broke them into. */
function rawLines(field: HTMLElement): RawLine[] {
  const lines: RawLine[] = [];
  const range = document.createRange();
  const walker = document.createTreeWalker(field, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    let offset = 0;
    // for…of walks code points, so a surrogate pair is never split.
    for (const char of (node as Text).data) {
      range.setStart(node, offset);
      offset += char.length;
      range.setEnd(node, offset);
      const rect = range.getClientRects()[0];
      if (char === "\n" || !rect) continue;
      const last = lines.at(-1);
      if (last && Math.abs(rect.top - last.top) < rect.height / 2) last.text += char;
      else lines.push({ top: rect.top, left: rect.left, height: rect.height, text: char });
    }
  }
  return lines;
}

/**
 * Reads every line the browser laid out in the Editor's Fields, page by page (docs/adr/0003).
 * `paper` is the Editor's page column; its top-left corner is the top-left of page 1.
 */
export function measureLayout(paper: HTMLElement, pageHeight: number): LetterLayout {
  const origin = paper.getBoundingClientRect();
  // Every page the paper shows, also one that holds only blank lines: the PDF numbers the same.
  const count = Math.round(origin.height / PX_PER_MM / pageHeight);
  const pages: LetterLayout = Array.from({ length: count }, () => []);
  for (const field of paper.querySelectorAll<HTMLElement>("[contenteditable]")) {
    const style = getComputedStyle(field);
    const toPt = (px: string) => (parseFloat(px) * 72) / 96;
    const firstLineSize = toPt(getComputedStyle(field, "::first-line").fontSize);
    const lineHeight = parseFloat(style.lineHeight);
    const bold = Number(style.fontWeight) >= 600;
    for (const [i, { top, left, height, text }] of rawLines(field).entries()) {
      const fontSize = i === 0 ? firstLineSize : toPt(style.fontSize);
      const trimmed = text.trimEnd(); // a soft wrap leaves its space hanging at the line end
      if (!trimmed) continue;
      // The glyph box sits centred in the line box, as CSS half-leading puts it.
      const y = (top - (lineHeight - height) / 2 - origin.top) / PX_PER_MM;
      const page = Math.floor(y / pageHeight);
      const line: Line = {
        x: (left - origin.left) / PX_PER_MM,
        y: y - page * pageHeight,
        runs: [{ text: trimmed, fontSize, bold }],
      };
      pages[page]!.push(line);
    }
  }
  return pages;
}
