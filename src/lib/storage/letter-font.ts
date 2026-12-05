import { del, get, set } from "idb-keyval";

/** A Built-in font kept by its name. Older entries may still hold an uploaded file's bytes. */
export interface StoredFont {
  name: string;
}

const KEY = "letter-font";

export const saveLetterFont = (font: StoredFont): Promise<void> => set(KEY, font);
export const loadLetterFont = (): Promise<StoredFont | undefined> => get<StoredFont>(KEY);
export const clearLetterFont = (): Promise<void> => del(KEY);
