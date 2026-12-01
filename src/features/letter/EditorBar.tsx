import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { AppMenubar, type AppMenuEntry } from "@/components/app-menubar";
import { pickFile } from "@/lib/files/pick-file";
import { BUILT_IN_FONTS, type BuiltInFont } from "@/lib/fonts";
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

/** The Standard and the Letter font. */
function letterMenu(p: EditorBarProps, t: TFunction): AppMenuEntry[] {
  return [
    { kind: "label", label: t("standard") },
    {
      kind: "radio",
      value: p.standardId,
      options: listStandards().map((s) => ({ value: s.id, label: s.label })),
      onChange: p.onStandardChange,
      disabled: p.previewing,
    },
    { kind: "separator" },
    {
      kind: "sub",
      label: `${t("font")}: ${p.font.font?.name ?? "Inter"}`,
      disabled: p.previewing,
      entries: [
        {
          kind: "radio",
          // An uploaded font matches no entry, so none is ticked.
          value: p.font.font?.data !== undefined ? "" : (p.font.font?.name ?? "Inter"),
          options: BUILT_IN_FONTS.map((name) => ({ value: name, label: name })),
          onChange: (name) => void p.font.choose(name as BuiltInFont),
        },
        { kind: "separator" },
        {
          kind: "item",
          label: t("uploadFont"),
          onSelect: () =>
            pickFile(LETTER_FONT_FORMATS.join(","), (file) => void p.font.upload(file)),
        },
      ],
    },
  ];
}

/** Saves and loads a Snippet for each Field. */
function snippetsMenu(p: EditorBarProps, t: TFunction): AppMenuEntry[] {
  return FIELDS.map((field) => ({
    kind: "sub",
    label: t(`field.${field}`),
    disabled: p.previewing,
    entries: [
      {
        kind: "item",
        label: t("save"),
        onSelect: () => void p.snippets.save(field),
      },
      {
        kind: "sub",
        label: t("load"),
        disabled: !p.snippets.snippetKeys[field]?.length,
        entries: (p.snippets.snippetKeys[field] ?? []).map((key) => ({
          kind: "item",
          label: key,
          onSelect: () => void p.snippets.load(field, key),
        })),
      },
    ],
  }));
}

/** Switches between the Editor and the Preview, and shows or hides the Guides. */
function viewMenu(p: EditorBarProps, t: TFunction): AppMenuEntry[] {
  return [
    {
      kind: "radio",
      value: p.previewing ? "preview" : "editor",
      options: [
        { value: "editor", label: t("editor") },
        { value: "preview", label: t("preview") },
      ],
      onChange: (view) => (view === "preview" ? p.onPreview() : p.onEditor()),
    },
    { kind: "separator" },
    {
      kind: "check",
      label: t("showGuides"),
      checked: p.showGuides,
      onChange: p.onToggleGuides,
      disabled: p.previewing,
    },
  ];
}

/** Every command that works on the letter; the ones that change it rest while the Preview shows. */
export function EditorBar(props: EditorBarProps) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <AppMenubar
          menus={[
            {
              label: t("file"),
              entries: [{ kind: "item", label: t("savePdf"), onSelect: props.onExport }],
            },
            { label: t("letter"), entries: letterMenu(props, t) },
            { label: t("snippets"), entries: snippetsMenu(props, t) },
            { label: t("view"), entries: viewMenu(props, t) },
          ]}
        />
      </div>
      {props.font.error && <p className="text-sm text-destructive">{props.font.error}</p>}
    </div>
  );
}
