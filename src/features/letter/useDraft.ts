import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "@yusufceng1z/ding-react";
import { loadDraft, saveDraft } from "@/lib/storage/draft";
import type { Template } from "./templates";

/**
 * Brings the Draft back into the letter once, then keeps it in step with every change. Returns
 * false until the Draft is back, so neither the Editor nor a save sees the empty start.
 */
export function useDraft(letter: Template, apply: (draft: Template) => void): boolean {
  const { t } = useTranslation();
  const [restored, setRestored] = useState(false);
  // Told once a session, not at every keystroke.
  const warned = useRef(false);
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
    if (!restored) return;
    void saveDraft({ fields, logo, standardId, pageNumber }).catch(() => {
      if (warned.current) return;
      warned.current = true;
      // It stays until closed: the letter is at stake.
      toast.warning(t("draftNotKept"), { description: t("draftNotKeptDescription"), duration: 0 });
    });
  }, [restored, fields, logo, standardId, pageNumber, t]);

  return restored;
}
