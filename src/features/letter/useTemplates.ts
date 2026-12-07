import { useEffect, useState } from "react";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { toast } from "@yusufceng1z/ding-react";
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

/** Deletes a saved Template without asking: the toast's Undo makes a slip harmless. */
async function removeTemplate(name: string, t: TFunction, relist: () => Promise<void>) {
  try {
    const template = await loadTemplate(name);
    await deleteTemplate(name);
    await relist();
    // Another tab deleted it first: there is nothing to bring back.
    if (template === undefined) return void toast.error(t("templateGone"));
    toast.success(t("templateDeleted", { name }), {
      action: {
        label: t("undo"),
        // shortcut: puts it back even over a Template saved under its name since; check first if
        // writers ever do that.
        onClick: () =>
          void saveTemplate(name, template).then(relist, (e: Error) =>
            toast.error(t("templateRestoreFailed"), { description: e.message }),
          ),
      },
    });
  } catch (e) {
    toast.error(t("templateDeleteFailed"), { description: (e as Error).message });
  }
}

/** The saved Template this name would replace, whatever its capitals; read afresh, as another tab may have saved one. */
const taken = (name: string, onError: (message: string) => void) =>
  listTemplateNames().then(
    // The exact name first: older saves may hold "Foo" and "foo" side by side.
    (names) =>
      names.find((n) => n === name) ?? names.find((n) => n.toLowerCase() === name.toLowerCase()),
    // Unread names could hide a Template a save would overwrite: say so and save nothing.
    (e: Error) => {
      onError(e.message);
      return null;
    },
  );

/**
 * Saves the letter as a Template and applies Templates to it, asking first when one would replace
 * the writer's text.
 */
export function useTemplates(letter: ReturnType<typeof useLetter>) {
  const { t } = useTranslation();
  const [names, setNames] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  // Why the last save failed, shown in the save dialog; null when it did not.
  const [error, setError] = useState<string | null>(null);
  // The Template waiting for the writer to confirm; null asks nothing.
  const [pending, setPending] = useState<Template | null>(null);

  const relist = async () => setNames(await listTemplateNames());
  // Blocked site data still lets the writer start from a Built-in Template.
  useEffect(() => void listTemplateNames().then(setNames, () => {}), []);

  const replaced = (template: Template) => replacedBy(template, letter.content);

  const choose = (template: Template) =>
    replaced(template).length ? setPending(template) : letter.apply(template);

  // Another tab may have deleted it since the menu listed it.
  const chooseSaved = async (name: string) => {
    const template = await loadTemplate<Template>(name);
    if (template) return choose(template);
    toast.error(t("templateGone"));
    await relist();
  };

  const save = async (name: string, replacing?: string) => {
    try {
      await saveTemplate(name, letter.template(), replacing);
      await relist();
      setError(null);
      setSaving(false);
      toast.success(t(replacing === undefined ? "templateSaved" : "templateReplaced", { name }));
    } catch (e) {
      setError((e as Error).message);
    }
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
    /** The saved Template this name would replace; null when the names cannot be read. */
    taken: (name: string) => taken(name, setError),
    save,
    remove: (name: string) => removeTemplate(name, t, relist),
  };
}
