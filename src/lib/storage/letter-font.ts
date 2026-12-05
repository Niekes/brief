import { del, get } from "idb-keyval";

/** A Built-in font kept by its name. Older entries may still hold an uploaded file's bytes. */
export interface StoredFont {
  name: string;
}

// brief 0.2 kept one Letter font for the whole app; Drafts saved then take it once. shortcut: no
// longer written, but never deleted while it names a Built-in font; delete it in a later release.
const KEY = "letter-font";

export const loadLetterFont = (): Promise<StoredFont | undefined> => get<StoredFont>(KEY);
export const clearLetterFont = (): Promise<void> => del(KEY);
