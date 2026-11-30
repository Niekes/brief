import { useTranslation } from "react-i18next";
import { AppButton } from "@/components/app-button";
import { AppDropdownMenu } from "@/components/app-dropdown-menu";
import { FIELDS, type TextZoneId } from "./fields";

export interface SnippetBarProps {
  snippetKeys: Record<string, string[]>;
  save: (field: TextZoneId) => Promise<void>;
  load: (field: TextZoneId, key: string) => Promise<void>;
}

/** Saves a Field's text under a name, or loads saved text into it. */
export function SnippetBar({ snippetKeys, save, load }: SnippetBarProps) {
  const { t } = useTranslation();
  return (
    <div className="mb-4 flex flex-wrap gap-x-6 gap-y-2">
      {FIELDS.map((field) => (
        <div key={field} className="flex items-center gap-2">
          <span className="text-sm font-medium">{t(`field.${field}`)}</span>
          <AppButton variant="secondary" onClick={() => void save(field)}>
            {t("save")}
          </AppButton>
          <AppDropdownMenu
            label={t("load")}
            items={snippetKeys[field] ?? []}
            onSelect={(key) => void load(field, key)}
          />
        </div>
      ))}
    </div>
  );
}
