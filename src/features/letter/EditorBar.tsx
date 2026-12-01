import { useTranslation } from "react-i18next";
import { AppInput } from "@/components/app-input";
import { AppMenubar } from "@/components/app-menubar";
import { pickFile } from "@/lib/files/pick-file";
import { listStandards } from "@/lib/standards/registry";
import { FIELDS, type TextZoneId } from "./fields";
import { LETTER_FONT_FORMATS } from "./font";

export interface EditorBarProps {
  previewing: boolean;
  onEditor: () => void;
  onPreview: () => void;
  showGuides: boolean;
  onToggleGuides: () => void;
  standardId: string;
  onStandardChange: (id: string) => void;
  fileName: string;
  onFileNameChange: (name: string) => void;
  fontName: string | undefined;
  onFont: (file: File) => void;
  onFontReset: () => void;
  snippetKeys: Record<string, string[]>;
  onSnippetSave: (field: TextZoneId) => void;
  onSnippetLoad: (field: TextZoneId, key: string) => void;
  onExport: () => void;
  /** How the last export went. */
  status: string;
  fontError: string | null;
}

/** Every command that works on the letter; the ones that change it rest while the Preview shows. */
export function EditorBar(props: EditorBarProps) {
  const { t } = useTranslation();
  const { previewing } = props;
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <AppMenubar
          menus={[
            {
              label: t("file"),
              entries: [{ kind: "item", label: t("savePdf"), onSelect: props.onExport }],
            },
            {
              label: t("letter"),
              entries: [
                { kind: "label", label: t("standard") },
                {
                  kind: "radio",
                  value: props.standardId,
                  options: listStandards().map((s) => ({ value: s.id, label: s.label })),
                  onChange: props.onStandardChange,
                  disabled: previewing,
                },
                { kind: "separator" },
                {
                  kind: "sub",
                  label: `${t("font")}: ${props.fontName ?? "Inter"}`,
                  disabled: previewing,
                  entries: [
                    {
                      kind: "item",
                      label: t("uploadFont"),
                      onSelect: () => pickFile(LETTER_FONT_FORMATS.join(","), props.onFont),
                    },
                    {
                      kind: "item",
                      label: t("defaultFont"),
                      onSelect: props.onFontReset,
                      disabled: !props.fontName,
                    },
                  ],
                },
              ],
            },
            {
              label: t("snippets"),
              entries: FIELDS.map((field) => ({
                kind: "sub",
                label: t(`field.${field}`),
                disabled: previewing,
                entries: [
                  { kind: "item", label: t("save"), onSelect: () => props.onSnippetSave(field) },
                  {
                    kind: "sub",
                    label: t("load"),
                    disabled: !props.snippetKeys[field]?.length,
                    entries: (props.snippetKeys[field] ?? []).map((key) => ({
                      kind: "item",
                      label: key,
                      onSelect: () => props.onSnippetLoad(field, key),
                    })),
                  },
                ],
              })),
            },
            {
              label: t("view"),
              entries: [
                {
                  kind: "radio",
                  value: previewing ? "preview" : "editor",
                  options: [
                    { value: "editor", label: t("editor") },
                    { value: "preview", label: t("preview") },
                  ],
                  onChange: (view) => (view === "preview" ? props.onPreview() : props.onEditor()),
                },
                { kind: "separator" },
                {
                  kind: "check",
                  label: t("showGuides"),
                  checked: props.showGuides,
                  onChange: props.onToggleGuides,
                  disabled: previewing,
                },
              ],
            },
          ]}
        />
        <div className="flex items-center gap-1">
          <AppInput
            label={t("fileName")}
            value={props.fileName}
            onChange={props.onFileNameChange}
          />
          <span className="text-sm text-muted-foreground">.pdf</span>
        </div>
      </div>
      {props.fontError && <p className="text-sm text-destructive">{props.fontError}</p>}
      {props.status && <p className="text-sm text-muted-foreground">{props.status}</p>}
    </div>
  );
}
