import { AppButton } from "@/components/app-button";

export interface ViewBarProps {
  previewing: boolean;
  onEditor: () => void;
  onPreview: () => void;
  showGuides: boolean;
  onToggleGuides: () => void;
}

/** Switches between the Editor and the Preview; the Guides belong to the Editor only. */
export function ViewBar({
  previewing,
  onEditor,
  onPreview,
  showGuides,
  onToggleGuides,
}: ViewBarProps) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <AppButton variant="secondary" pressed={!previewing} onClick={onEditor}>
        Editor
      </AppButton>
      <AppButton variant="secondary" pressed={previewing} onClick={onPreview}>
        Vorschau
      </AppButton>
      {previewing ? null : (
        <AppButton variant="ghost" onClick={onToggleGuides}>
          {showGuides ? "Hilfslinien ausblenden" : "Hilfslinien einblenden"}
        </AppButton>
      )}
    </div>
  );
}
