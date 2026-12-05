import { toast } from "@yusufceng1z/ding-react";
import type { TFunction } from "i18next";

/** Where a Dictation writes: a Field and the cursor in it when the Dictation started. */
export interface Target {
  field: HTMLElement;
  range: Range;
}

// A Field is an editable element named by its label, which finds it again once it is drawn anew.
const FIELD = "[contenteditable][aria-label]";

/** The Field the writer is in, with its cursor; null outside every Field. */
export function targetNow(): Target | null {
  const field = document.activeElement;
  if (!(field instanceof HTMLElement) || !field.matches(FIELD)) return null;
  // A focused Field always holds the selection, if only as a cursor.
  return { field, range: getSelection()!.getRangeAt(0).cloneRange() };
}

// The Target's Field, or the one drawn in its place after a trip to the Preview, with the cursor
// placed: where it was, or at the end of the new one; null while no such Field is on screen.
function placeCursor({ field, range }: Target) {
  const selection = getSelection()!;
  selection.removeAllRanges();
  // The range is live: text written into the Field meanwhile moves it, never out of the Field.
  if (field.isConnected) {
    field.focus();
    selection.addRange(range);
    return field;
  }
  const label = CSS.escape(field.getAttribute("aria-label")!);
  const again = document.querySelector<HTMLElement>(`${FIELD}[aria-label="${label}"]`);
  if (!again) return null;
  again.focus();
  selection.collapse(again, again.childNodes.length);
  return again;
}

// Types the words at the cursor, through the browser so Cmd+Z undoes them; false with no Field.
function insert(target: Target, text: string) {
  const field = placeCursor(target);
  if (!field) return false;
  // The text before the cursor, or before the selection the words replace.
  const cursor = getSelection()!.getRangeAt(0);
  const before = document.createRange();
  before.setStart(field, 0);
  before.setEnd(cursor.startContainer, cursor.startOffset);
  const space = /\S$/.test(before.toString()) ? " " : "";
  // Deprecated, yet the only way to type into a Field that keeps the browser's undo.
  return document.execCommand("insertText", false, space + text);
}

/** Writes a Dictation's words into its Field, else onto the clipboard, and tells the writer. */
export async function deliver(target: Target | null, text: string, t: TFunction) {
  if (!text.trim()) return void toast.info(t("dictationNothing"));
  if (target && insert(target, text)) return;
  const copiedPatch = { type: "success" as const, title: t("dictationCopied"), description: "" };
  try {
    await navigator.clipboard.writeText(text);
    toast.success(copiedPatch.title, { description: t("dictationCopiedDescription") });
  } catch {
    // Too long after the click, the browser refuses the clipboard: a click on Copy gives it.
    toast.info(t("dictationReady"), {
      description: text,
      action: {
        label: t("dictationCopy"),
        // Ding applies only a patch returned at once; the click itself lets the copy through.
        onClick: () => {
          void navigator.clipboard.writeText(text);
          return copiedPatch;
        },
      },
    });
  }
}
