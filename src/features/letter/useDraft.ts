import { useEffect, useState } from "react";
import { loadDraft, saveDraft } from "@/lib/storage/draft";
import type { Template } from "./templates";

/**
 * Brings the Draft back into the letter once, then keeps it in step with every change. Returns
 * false until the Draft is back, so neither the Editor nor a save sees the empty start.
 */
export function useDraft(letter: Template, apply: (draft: Template) => void): boolean {
  const [restored, setRestored] = useState(false);
  const { fields, logo, standardId, pageNumber } = letter;

  // Blocked site data only costs the Draft: the writer still starts, from an empty letter.
  useEffect(() => {
    void loadDraft<Template>()
      .then((draft) => draft && apply(draft))
      .catch(() => {})
      .finally(() => setRestored(true));
    // Once, on mount: a later apply would put the old Draft over the writer's text.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // shortcut: saved on every change, so a reload right after a keystroke can race the write; the
  // app only reloads for an Update when the writer is idle (docs/adr/0006). Debounce + flush if not.
  useEffect(() => {
    if (restored) void saveDraft({ fields, logo, standardId, pageNumber }).catch(() => {});
  }, [restored, fields, logo, standardId, pageNumber]);

  return restored;
}
