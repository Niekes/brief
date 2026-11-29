import { del, get, set } from "idb-keyval";

/** A font file kept as its name and raw bytes. */
export interface StoredFont {
  name: string;
  data: ArrayBuffer;
}

const KEY = "letter-font";

export const saveLetterFont = (font: StoredFont): Promise<void> => set(KEY, font);
export const loadLetterFont = (): Promise<StoredFont | undefined> => get<StoredFont>(KEY);
export const clearLetterFont = (): Promise<void> => del(KEY);
