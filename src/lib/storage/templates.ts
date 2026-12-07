import { del, get, keys, set } from "idb-keyval";

const PREFIX = "template:";

/** Saves a Template under this name, in place of the one named `replacing` when that is given. */
export async function saveTemplate(name: string, template: unknown, replacing?: string) {
  await set(PREFIX + name, template);
  // Saved first, so a failure here still leaves the letter kept under one of the two names.
  if (replacing !== undefined && replacing !== name) await del(PREFIX + replacing);
}

export const deleteTemplate = (name: string): Promise<void> => del(PREFIX + name);

export const loadTemplate = <T>(name: string): Promise<T | undefined> => get<T>(PREFIX + name);

/** The names of the saved Templates, in IndexedDB's key order. */
export async function listTemplateNames(): Promise<string[]> {
  return (await keys())
    .map(String)
    .filter((key) => key.startsWith(PREFIX))
    .map((key) => key.slice(PREFIX.length));
}
