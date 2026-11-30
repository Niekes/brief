import { AppButton } from "@/components/app-button";
import { AppFileInput, AppInput } from "@/components/app-input";
import { AppSelect } from "@/components/app-select";
import { listStandards } from "@/lib/standards/registry";
import { LETTER_FONT_FORMATS } from "./font";

export interface ToolbarProps {
  standardId: string;
  onStandardChange: (id: string) => void;
  fileName: string;
  onFileNameChange: (name: string) => void;
  fontName: string | undefined;
  fontError: string | null;
  onFont: (file: File) => void;
  onFontReset: () => void;
}

export function Toolbar({
  standardId,
  onStandardChange,
  fileName,
  onFileNameChange,
  fontName,
  fontError,
  onFont,
  onFontReset,
}: ToolbarProps) {
  return (
    <div className="mb-4">
      <div className="flex flex-wrap items-end gap-3">
        <AppSelect
          label="Norm"
          options={listStandards().map((s) => ({ value: s.id, label: s.label }))}
          value={standardId}
          onValueChange={onStandardChange}
        />
        <div className="flex items-end gap-1">
          <AppInput label="Dateiname" value={fileName} onChange={onFileNameChange} />
          <span className="pb-2 text-sm">.pdf</span>
        </div>
        <AppFileInput label="Schrift" accept={LETTER_FONT_FORMATS.join(",")} onFile={onFont} />
        <span className="pb-2 text-sm">{fontName ?? "Inter"}</span>
        {fontName ? (
          <AppButton variant="secondary" onClick={onFontReset}>
            Standardschrift
          </AppButton>
        ) : null}
      </div>
      {fontError ? <p className="mt-2 text-sm text-destructive">{fontError}</p> : null}
    </div>
  );
}
