import type { Dispatch, SetStateAction } from "react";
import { AppButton } from "@/components/app-button";
import { AppDropdownMenu } from "@/components/app-dropdown-menu";
import { AppTextarea } from "@/components/app-textarea";
import { FIELD_LABELS, FIELDS, type TextZoneId } from "./fields";

const ROWS: Partial<Record<TextZoneId, number>> = { address: 9, infoBlock: 5, body: 8 };

export interface LetterFieldsProps {
  values: Record<string, string>;
  setValues: Dispatch<SetStateAction<Record<string, string>>>;
  snippetKeys: Record<string, string[]>;
  save: (field: TextZoneId) => Promise<void>;
  load: (field: TextZoneId, key: string) => Promise<void>;
}

export function LetterFields({ values, setValues, snippetKeys, save, load }: LetterFieldsProps) {
  return (
    <>
      {FIELDS.map((field) => (
        <div key={field} className="mb-3">
          <AppTextarea
            label={FIELD_LABELS[field]}
            value={values[field] ?? ""}
            onChange={(value) => setValues((prev) => ({ ...prev, [field]: value }))}
            rows={ROWS[field] ?? 2}
          />
          <div className="mt-1 flex gap-2">
            <AppButton variant="secondary" onClick={() => void save(field)}>
              Speichern
            </AppButton>
            <AppDropdownMenu
              label="Laden…"
              items={snippetKeys[field] ?? []}
              onSelect={(key) => void load(field, key)}
            />
          </div>
        </div>
      ))}
    </>
  );
}
