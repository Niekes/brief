import { get, set } from "idb-keyval";

const KEY = "draft";

export const saveDraft = (draft: unknown): Promise<void> => set(KEY, draft);
export const loadDraft = <T>(): Promise<T | undefined> => get<T>(KEY);
