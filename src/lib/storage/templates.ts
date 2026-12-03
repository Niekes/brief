import { del, get, keys, set } from "idb-keyval";

const PREFIX = "template:";

export const saveTemplate = (name: string, template: unknown): Promise<void> =>
  set(PREFIX + name, template);

export const deleteTemplate = (name: string): Promise<void> => del(PREFIX + name);

export const loadTemplate = <T>(name: string): Promise<T | undefined> => get<T>(PREFIX + name);

/** The names of the saved Templates, in IndexedDB's key order. */
export async function listTemplateNames(): Promise<string[]> {
  return (await keys())
    .map(String)
    .filter((key) => key.startsWith(PREFIX))
    .map((key) => key.slice(PREFIX.length));
}
