import { useEffect, useState } from "react";
import {
  deleteTemplate,
  listTemplateNames,
  loadTemplate,
  saveTemplate,
} from "@/lib/storage/templates";
import type { TextZoneId } from "@/lib/standards/types";
import type { Template } from "./templates";
import type { LetterContent } from "./types";
import type { useLetter } from "./useLetter";

/** The Fields the Template would change that already hold text, or the Letterhead its Logo. */
const replacedBy = (template: Template, content: LetterContent): (TextZoneId | "letterhead")[] => [
  ...(Object.entries(template.fields) as [TextZoneId, string][])
    .filter(([id, text]) => content[id].trim() && content[id] !== text)
    .map(([id]) => id),
  ...(template.logo !== undefined && content.logo && content.logo !== template.logo
    ? (["letterhead"] as const)
    : []),
];

/**
 * Saves the letter as a Template and applies Templates to it, asking first when one would replace
 * the writer's text.
 */
export function useTemplates(letter: ReturnType<typeof useLetter>) {
  const [names, setNames] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  // Why the last save failed, shown in the save dialog; null when it did not.
  const [error, setError] = useState<string | null>(null);
  // The Template waiting for the writer to confirm; null asks nothing.
  const [pending, setPending] = useState<Template | null>(null);

  // Blocked site data still lets the writer start from a Built-in Template.
  useEffect(() => void listTemplateNames().then(setNames, () => {}), []);

  const replaced = (template: Template) => replacedBy(template, letter.content);

  const choose = (template: Template) =>
    replaced(template).length ? setPending(template) : letter.apply(template);

  // shortcut: a Template another tab deleted since the menu listed it throws here and applies
  // nothing; re-list the names on focus if several tabs ever matter.
  const chooseSaved = async (name: string) => choose((await loadTemplate<Template>(name))!);

  const save = async (name: string) => {
    try {
      await saveTemplate(name, letter.template());
      setNames(await listTemplateNames());
      setError(null);
      setSaving(false);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const remove = async (name: string) => {
    await deleteTemplate(name);
    setNames(await listTemplateNames());
  };

  const confirm = () => {
    letter.apply(pending!);
    setPending(null);
  };

  return {
    names,
    choose,
    chooseSaved,
    /** The Fields the waiting Template would replace; empty when none waits. */
    pending: pending ? replaced(pending) : [],
    confirm,
    cancel: () => setPending(null),
    saving,
    setSaving,
    error,
    save,
    remove,
  };
}
