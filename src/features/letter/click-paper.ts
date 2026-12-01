import type { MouseEvent } from "react";
import { type LetterStandard } from "@/lib/standards/types";
import { PX_PER_MM } from "@/lib/standards/units";
import { lineHeightMm, type Gap } from "./page-breaks";

/** Puts the caret at the end of a Field's text. */
function caretToEnd(field: HTMLElement) {
  field.focus();
  const selection = getSelection()!;
  selection.selectAllChildren(field);
  selection.collapseToEnd();
}

/** Below a Field's text, a click puts the caret at its end. */
function clickField(e: MouseEvent<HTMLElement>, field: HTMLElement) {
  // Chrome does this itself only on macOS; elsewhere it keeps the click's x on the last line.
  const text = document.createRange();
  text.selectNodeContents(field);
  if (e.clientY > text.getBoundingClientRect().bottom) {
    e.preventDefault();
    caretToEnd(field);
  }
}

/**
 * Steers a click on the paper to the right Field. Below a Field's text the caret goes to the end
 * of it. On the bare paper in the Body's column, below the Body's top, it goes to the Body: into a
 * Page break to the nearest line, below the text to its end. Anywhere else, including the last
 * page's bottom margin, the click changes nothing, so the focused Field keeps the caret.
 */
export function clickPaper(
  e: MouseEvent<HTMLElement>,
  standard: LetterStandard,
  gaps: Gap[],
  bodyZone: HTMLElement,
) {
  const target = e.target as Element;
  const field = target.closest<HTMLElement>("[contenteditable]");
  if (field) return clickField(e, field);
  if (target.closest("button")) return;
  e.preventDefault();
  const body = bodyZone.firstElementChild as HTMLElement;
  const box = body.getBoundingClientRect();
  if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top) return;

  const atMm = (e.clientY - box.top) / PX_PER_MM;
  const gap = gaps.find(({ start, end }) => atMm >= start && atMm < end);
  // The last gap runs into the last page's bottom margin, which is not a Page break.
  const lastMarginMm = gaps.at(-1)!.end - standard.margins.top - standard.margins.bottom;
  if (atMm >= lastMarginMm) return;
  const half = lineHeightMm(standard) / 2;
  const yMm = gap ? (atMm - gap.start < gap.end - atMm ? gap.start - half : gap.end + half) : atMm;
  const caret = document.caretPositionFromPoint(e.clientX, box.top + yMm * PX_PER_MM);

  if (caret && yMm * PX_PER_MM < box.height) {
    body.focus();
    getSelection()!.collapse(caret.offsetNode, caret.offset);
  } else {
    caretToEnd(body);
  }
}
