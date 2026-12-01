import { useTranslation } from "react-i18next";
import { AppMenubar } from "@/components/app-menubar";
import { pickFile } from "@/lib/files/pick-file";
import { listStandards } from "@/lib/standards/registry";
import { FIELDS } from "./fields";
import { LETTER_FONT_FORMATS } from "./font";
import type { useLetterFont } from "./useLetterFont";
import type { useSnippets } from "./useSnippets";

export interface EditorBarProps {
  previewing: boolean;
  onEditor: () => void;
  onPreview: () => void;
  showGuides: boolean;
  onToggleGuides: () => void;
  standardId: string;
  onStandardChange: (id: string) => void;
  font: ReturnType<typeof useLetterFont>;
  snippets: ReturnType<typeof useSnippets>;
  onExport: () => void;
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
                  label: `${t("font")}: ${props.font.font?.name ?? "Inter"}`,
                  disabled: previewing,
                  entries: [
                    {
                      kind: "item",
                      label: t("uploadFont"),
                      onSelect: () =>
                        pickFile(
                          LETTER_FONT_FORMATS.join(","),
                          (file) => void props.font.upload(file),
                        ),
                    },
                    {
                      kind: "item",
                      label: t("defaultFont"),
                      onSelect: () => void props.font.reset(),
                      disabled: !props.font.font,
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
                  {
                    kind: "item",
                    label: t("save"),
                    onSelect: () => void props.snippets.save(field),
                  },
                  {
                    kind: "sub",
                    label: t("load"),
                    disabled: !props.snippets.snippetKeys[field]?.length,
                    entries: (props.snippets.snippetKeys[field] ?? []).map((key) => ({
                      kind: "item",
                      label: key,
                      onSelect: () => void props.snippets.load(field, key),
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
      </div>
      {props.font.error && <p className="text-sm text-destructive">{props.font.error}</p>}
    </div>
  );
}
