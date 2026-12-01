import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { listSnippetKeys, loadSnippet, saveSnippet } from "@/lib/storage/snippets";
import { FIELDS, type TextZoneId } from "./fields";

export function useSnippets() {
  const { t } = useTranslation();
  const [values, setValues] = useState<Record<string, string>>({});
  const [snippetKeys, setSnippetKeys] = useState<Record<string, string[]>>({});

  useEffect(() => {
    void (async () => {
      const keys: Record<string, string[]> = {};
      for (const field of FIELDS) keys[field] = await listSnippetKeys(field);
      setSnippetKeys(keys);
    })();
  }, []);

  const save = async (field: TextZoneId) => {
    const key = window.prompt(t("snippetName", { field: t(`field.${field}`) }));
    if (!key || !values[field]) return;
    await saveSnippet(field, key, values[field]);
    setSnippetKeys((prev) => ({ ...prev, [field]: [...new Set([...(prev[field] ?? []), key])] }));
  };

  const load = async (field: TextZoneId, key: string) => {
    const value = await loadSnippet(field, key);
    if (value !== undefined) setValues((prev) => ({ ...prev, [field]: value }));
  };

  return { values, setValues, snippetKeys, save, load };
}
