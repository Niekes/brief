import { useEffect, useState } from "react";
import {
  deleteTemplate,
  listTemplateNames,
  loadTemplate,
  saveTemplate,
} from "@/lib/storage/templates";
import type { TextZoneId } from "@/lib/standards/types";
import type { Template } from "./templates";
import type { useLetter } from "./useLetter";

/**
 * Saves the letter as a Template and applies Templates to it, asking first when one would replace
 * the writer's text.
 */
export function useTemplates(letter: ReturnType<typeof useLetter>) {
  const [names, setNames] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  // The Template waiting for the writer to confirm; null asks nothing.
  const [pending, setPending] = useState<Template | null>(null);

  useEffect(() => void listTemplateNames().then(setNames), []);

  /** The Fields the Template would change that already hold text. */
  const replaced = (template: Template) =>
    (Object.entries(template.fields) as [TextZoneId, string][])
      .filter(([id, text]) => letter.content[id] && letter.content[id] !== text)
      .map(([id]) => id);

  const choose = (template: Template) =>
    replaced(template).length ? setPending(template) : letter.apply(template);

  // shortcut: a Template another tab deleted since the menu listed it throws here and applies
  // nothing; re-list the names on focus if several tabs ever matter.
  const chooseSaved = async (name: string) => choose((await loadTemplate<Template>(name))!);

  const save = async (name: string) => {
    await saveTemplate(name, letter.template());
    setNames(await listTemplateNames());
    setSaving(false);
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
    save,
    remove,
  };
}
