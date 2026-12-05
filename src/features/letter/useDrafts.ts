import {
  startTransition,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import { useTranslation } from "react-i18next";
import { toast } from "@yusufceng1z/ding-react";
import { debounced } from "@/lib/debounced";
import {
  deleteDraft,
  loadDrafts,
  saveDraft,
  saveDraftTabs,
  type DraftTabs,
} from "@/lib/storage/draft";
import { standardFor } from "@/lib/standards/registry";
import { isEmpty, NEW_LETTER, type Template } from "./templates";
import { legacyFont } from "./useLetterFont";

type SaveState = "saving" | "saved" | "failed";

// Storage that fails costs only what it would have kept: the writer goes on writing.
const ignore = () => {};

/** Whether two letters hold the same; the Logo, a long data URL, is compared by reference. */
const same = (a: Template, b: Template) =>
  a.logo === b.logo &&
  JSON.stringify([a.fields, a.standardId, a.pageNumber, a.font]) ===
    JSON.stringify([b.fields, b.standardId, b.pageNumber, b.font]);

/** What a Draft's tab needs to know of it. */
const describe = (id: string, draft: Template) => ({
  id,
  subject: draft.fields.subject?.trim() ?? "",
  empty: isEmpty(draft),
});

/**
 * Saves the Draft that shows 500 ms after the writer stops changing it, and at once on a flush, a
 * reload or closing the app. Nothing saves until the Drafts are restored, so no save sees the empty
 * start.
 */
function useDraftSaving(letter: Template, tabs: DraftTabs, restored: boolean) {
  const id = tabs.active;
  const [status, setStatus] = useState<{ id: string; state: SaveState } | null>(null);
  const [saver] = useState(() => debounced(500));
  // What storage holds, or is about to, for the Draft that shows: the letter differing is an edit.
  const stored = useRef(letter);
  const { t } = useTranslation();
  // The warning that the letter will not outlast a reload: once a session, not at every save.
  const warned = useRef(false);

  useEffect(() => {
    if (!restored || same(letter, stored.current)) return;
    stored.current = letter;
    // A transition: an urgent update here, after every keystroke's own, could chain past React's limit.
    startTransition(() => setStatus({ id, state: "saving" }));
    // Only the newest save speaks: an older one ending, or one ending after a switch, says nothing.
    const end = (state: SaveState) => stored.current === letter && setStatus({ id, state });
    const failed = () => {
      end("failed");
      // It stays until closed: the letter is at stake.
      if (!warned.current)
        toast.warning(t("draftNotKept"), {
          description: t("draftNotKeptDescription"),
          duration: 0,
        });
      warned.current = true;
    };
    // The tab list too, so Saved means a reload brings this Draft back.
    saver.schedule(() =>
      Promise.all([saveDraft(id, letter), saveDraftTabs(tabs)]).then(() => end("saved"), failed),
    );
  }, [restored, letter, id, tabs, saver, t]);

  useEffect(() => {
    window.addEventListener("pagehide", saver.flush);
    return () => {
      window.removeEventListener("pagehide", saver.flush);
      saver.flush();
    };
  }, [saver]);

  return {
    /** How saving the Draft that shows went; null until the writer changes it. */
    status: status?.id === id ? status.state : null,
    flush: saver.flush,
    cancel: saver.cancel,
    /** Takes this Draft, about to show, as what storage holds, with no status until it is changed. */
    markShown: (draft: Template) => {
      // One without a Standard keeps the current one, so it holds that.
      stored.current = { ...draft, standardId: (draft.standardId ?? letter.standardId)! };
      setStatus(null);
    },
  };
}

/**
 * Brings the saved Drafts back once, on mount, unwritten ones as empty letters, then reports it is
 * done. With none saved, the first tab is one never written. Blocked site data only costs the
 * Drafts: the writer starts from an empty letter.
 */
function useRestore(
  onRestore: (saved: { tabs: DraftTabs; drafts: Template[] }) => void,
  onDone: (done: true) => void,
) {
  useEffect(() => {
    const loaded = loadDrafts<Template>().catch(ignore);
    void Promise.all([loaded, legacyFont().catch(() => "Inter" as const)])
      .then(([saved, font]) => {
        const id = crypto.randomUUID();
        const { tabs, drafts } = saved ?? { tabs: { ids: [id], active: id }, drafts: [] };
        // A Draft saved before Drafts held the Letter font is set in the app's old one, for good.
        const filled = tabs.ids.map((_, i) => ({ font, ...(drafts[i] ?? NEW_LETTER) }));
        tabs.ids.forEach((id, i) => {
          if (drafts[i] && !drafts[i].font) void saveDraft(id, filled[i]).catch(ignore);
        });
        onRestore({ tabs, drafts: filled });
      })
      .finally(() => onDone(true));
    // Once, on mount: a later apply would put the old Draft over the writer's text.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

/**
 * Gives the Interface language's Standard, for a new Draft. On a language switch every empty Draft
 * still under the last language's Standard moves to the new one's; any other keeps its own.
 */
function useFollowLanguage(
  letter: Template,
  tabs: DraftTabs,
  waiting: Record<string, Template>,
  setWaiting: Dispatch<SetStateAction<Record<string, Template>>>,
  apply: (draft: Template) => void,
) {
  const { i18n } = useTranslation();
  const standardId = standardFor(i18n.language).id;
  const last = useRef(standardId);
  useEffect(() => {
    const before = last.current;
    last.current = standardId;
    if (before === standardId) return;
    const follows = (draft: Template) => isEmpty(draft) && draft.standardId === before;
    if (follows(letter)) apply({ fields: {}, standardId });
    // Only open tabs: waiting keeps closed Drafts, and the copy of the one that shows is stale.
    for (const id of tabs.ids) {
      const draft = waiting[id]!;
      if (id === tabs.active || !follows(draft)) continue;
      const moved = { ...draft, standardId };
      void saveDraft(id, moved).catch(ignore);
      setWaiting((all) => ({ ...all, [id]: moved }));
    }
    // Only on a switch: the Drafts changing is no reason to look again.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [standardId]);
  return standardId;
}

/**
 * The writer's Drafts, one per tab. The one that shows is the letter itself; the rest wait here.
 * Restored stays false until they are back, so the Editor never shows the empty start.
 */
export function useDrafts(letter: Template, apply: (draft: Template) => void) {
  const first = useState(() => crypto.randomUUID())[0];
  const [tabs, setTabs] = useState<DraftTabs>({ ids: [first], active: first });
  const [waiting, setWaiting] = useState<Record<string, Template>>({});
  const [restored, setRestored] = useState(false);
  const saving = useDraftSaving(letter, tabs, restored);
  const languageStandard = useFollowLanguage(letter, tabs, waiting, setWaiting, apply);
  const show = (draft: Template) => {
    saving.markShown(draft);
    apply(draft);
  };
  useRestore((saved) => {
    setTabs(saved.tabs);
    setWaiting(Object.fromEntries(saved.tabs.ids.map((id, i) => [id, saved.drafts[i]!])));
    show(saved.drafts[saved.tabs.ids.indexOf(saved.tabs.active)]!);
  }, setRestored);

  useEffect(() => {
    if (restored) void saveDraftTabs(tabs).catch(ignore);
  }, [restored, tabs]);

  /** Shows another Draft, keeping the one that showed until now. */
  const switchTo = (ids: string[], id: string, draft: Template) => {
    saving.flush();
    setWaiting((all) => ({ ...all, [tabs.active]: letter, [id]: draft }));
    setTabs({ ids, active: id });
    show(draft);
  };

  /** Opens an empty Draft at the end, under the language's Standard, in the Letter font that showed. */
  const add = (ids = tabs.ids) => {
    const id = crypto.randomUUID();
    const draft = { ...NEW_LETTER, standardId: languageStandard, font: letter.font };
    void saveDraft(id, draft).catch(ignore);
    switchTo([...ids, id], id, draft);
  };

  /** Deletes a Draft for good; closing the last opens an empty one. */
  const close = (id: string) => {
    const ids = tabs.ids.filter((other) => other !== id);
    // A waiting save also writes the tab list, so it goes first, before the shorter list.
    if (id === tabs.active) saving.cancel();
    else saving.flush();
    void deleteDraft(id).catch(ignore);
    if (id !== tabs.active) return setTabs({ ...tabs, ids });
    if (!ids.length) return add([]);
    const next = tabs.ids[tabs.ids.indexOf(id) + 1] ?? ids.at(-1)!;
    switchTo(ids, next, waiting[next]!);
  };

  return {
    restored,
    active: tabs.active,
    tabs: tabs.ids.map((id) => describe(id, id === tabs.active ? letter : waiting[id]!)),
    status: saving.status,
    open: (id: string) => id !== tabs.active && switchTo(tabs.ids, id, waiting[id]!),
    add: () => add(),
    close,
  };
}
