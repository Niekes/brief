import { del, get, getMany, set } from "idb-keyval";

/** The open Drafts in tab order, and the one that shows. */
export interface DraftTabs {
  ids: string[];
  active: string;
}

const TABS = "drafts";
const PREFIX = "draft:";
// brief 0.2 kept one Draft under this key; it opens as the first tab. shortcut: never deleted,
// it is ignored once TABS exists; delete it in a later release.
const SINGLE = "draft";
const FIRST = "1";

export const saveDraft = (id: string, draft: unknown): Promise<void> => set(PREFIX + id, draft);
export const deleteDraft = (id: string): Promise<void> => del(PREFIX + id);
// shortcut: each window of the app writes its own whole list, so with two open the last to change
// its tabs drops the other's new Drafts from the list (their text stays stored); merge if it matters.
export const saveDraftTabs = (tabs: DraftTabs): Promise<void> => set(TABS, tabs);

/** The open Drafts and their tabs; a Draft never written comes back undefined. */
export async function loadDrafts<T>(): Promise<
  { tabs: DraftTabs; drafts: (T | undefined)[] } | undefined
> {
  const tabs = await get<DraftTabs>(TABS);
  if (tabs) return { tabs, drafts: await getMany<T>(tabs.ids.map((id) => PREFIX + id)) };
  const single = await get<T>(SINGLE);
  if (single === undefined) return undefined;
  // Under a key of its own at once: the next start reads TABS and no longer looks here.
  // A failed write still opens the letter: it stays under SINGLE for the next start.
  await saveDraft(FIRST, single).catch(() => {});
  return { tabs: { ids: [FIRST], active: FIRST }, drafts: [single] };
}
