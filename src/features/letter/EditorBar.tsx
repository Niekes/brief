import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { AppMenubar, type AppMenuEntry } from "@/components/app-menubar";
import { AppTabList } from "@/components/app-tabs";
import { pickFile } from "@/lib/files/pick-file";
import { BUILT_IN_FONTS, fontStack, type BuiltInFont } from "@/lib/fonts";
import {
  PAGE_NUMBER_FORMATS,
  pageNumberParts,
  type PageNumberFormat,
} from "@/lib/standards/page-number";
import { listStandards } from "@/lib/standards/registry";
import { LETTER_FONT_FORMATS } from "./font";
import { BUILT_IN_TEMPLATES } from "./templates";
import { TemplateDialogs } from "./TemplateDialogs";
import type { useLetter } from "./useLetter";
import { useTemplates } from "./useTemplates";

export interface EditorBarProps {
  previewing: boolean;
  showGuides: boolean;
  onToggleGuides: () => void;
  /** The letter the menus work on: its Standard, Letter font, Page number and Templates. */
  letter: ReturnType<typeof useLetter>;
  onExport: () => void;
}

/** None, or the Page number's formats as they print, on page 1 of 2. */
function pageNumberMenu(p: EditorBarProps, t: TFunction): AppMenuEntry {
  const { pageNumber, setPageNumber } = p.letter;
  const options = [
    { value: "none", label: t("pageNumberNone") },
    ...PAGE_NUMBER_FORMATS.map((format) => ({
      value: format,
      label: pageNumberParts(format, t("pageWord"), 1, 2).join(""),
    })),
  ];
  const value = pageNumber ?? "none";
  return {
    kind: "sub",
    label: `${t("pageNumber")}: ${options.find((o) => o.value === value)!.label}`,
    disabled: p.previewing,
    entries: [
      {
        kind: "radio",
        value,
        options,
        onChange: (v) => setPageNumber(v === "none" ? null : (v as PageNumberFormat)),
      },
    ],
  };
}

/** The Standard and the Page number. */
function letterMenu(p: EditorBarProps, t: TFunction): AppMenuEntry[] {
  return [
    { kind: "label", label: t("standard") },
    {
      kind: "radio",
      value: p.letter.standardId,
      options: listStandards().map((s) => ({ value: s.id, label: s.label })),
      onChange: p.letter.setStandardId,
      disabled: p.previewing,
    },
    { kind: "separator" },
    pageNumberMenu(p, t),
  ];
}

/** The Built-in fonts and an uploaded one, each named in its own face, and uploading another. */
function fontMenu(p: EditorBarProps, t: TFunction): AppMenuEntry[] {
  const { font } = p.letter;
  const uploaded = font.font?.data !== undefined ? font.font.name : null;
  const options = BUILT_IN_FONTS.map((name) => ({ value: name, label: name, font: `"${name}"` }));
  return [
    {
      kind: "radio",
      value: font.font?.name ?? "Inter",
      options: uploaded
        ? [...options, { value: uploaded, label: uploaded, font: fontStack(true) }]
        : options,
      // Picking the uploaded font again keeps it.
      onChange: (name) => name !== uploaded && void font.choose(name as BuiltInFont),
      disabled: p.previewing,
    },
    { kind: "separator" },
    {
      kind: "item",
      label: t("uploadFont"),
      disabled: p.previewing,
      onSelect: () => pickFile(LETTER_FONT_FORMATS.join(","), (file) => void font.upload(file)),
    },
  ];
}

/** The Built-in Templates in the Interface language, the writer's own, and saving a new one. */
function templatesMenu(
  p: EditorBarProps,
  templates: ReturnType<typeof useTemplates>,
  t: TFunction,
): AppMenuEntry[] {
  const disabled = p.previewing;
  const builtIn = BUILT_IN_TEMPLATES.map((id): AppMenuEntry => ({
    kind: "item",
    label: t(`template.${id}`),
    disabled,
    onSelect: () =>
      templates.choose({
        fields: { subject: t(`template.${id}.subject`), body: t(`template.${id}.body`) },
      }),
  }));
  const saved = templates.names.map((name): AppMenuEntry => ({
    kind: "item",
    label: name,
    disabled,
    onSelect: () => void templates.chooseSaved(name),
  }));
  return [
    ...builtIn,
    { kind: "separator" },
    ...(saved.length ? [...saved, { kind: "separator" } as const] : []),
    {
      kind: "item",
      label: t("saveTemplate"),
      disabled,
      onSelect: () => templates.setSaving(true),
    },
    {
      kind: "sub",
      label: t("deleteTemplate"),
      disabled: disabled || !saved.length,
      entries: templates.names.map((name) => ({
        kind: "item",
        label: name,
        onSelect: () => void templates.remove(name),
      })),
    },
  ];
}

/** Shows or hides the Guides. */
function viewMenu(p: EditorBarProps, t: TFunction): AppMenuEntry[] {
  return [
    {
      kind: "check",
      label: t("showGuides"),
      checked: p.showGuides,
      onChange: p.onToggleGuides,
      disabled: p.previewing,
    },
  ];
}

/**
 * Every command that works on the letter, the ones that change it resting while the Preview shows,
 * and on the right the tabs that switch between the Editor and the Preview.
 */
export function EditorBar(props: EditorBarProps) {
  const { t } = useTranslation();
  const { font } = props.letter;
  const templates = useTemplates(props.letter);
  return (
    <div className="flex flex-col gap-1">
      <AppMenubar
        menus={[
          {
            label: t("file"),
            entries: [{ kind: "item", label: t("savePdf"), onSelect: props.onExport }],
          },
          { label: t("letter"), entries: letterMenu(props, t) },
          { label: t("font"), entries: fontMenu(props, t) },
          { label: t("templates"), entries: templatesMenu(props, templates, t) },
          { label: t("view"), entries: viewMenu(props, t) },
        ]}
        end={
          <AppTabList
            label={t("view")}
            options={[
              { value: "editor", label: t("editor") },
              { value: "preview", label: t("preview") },
            ]}
          />
        }
      />
      {font.error && <p className="text-sm text-destructive">{font.error}</p>}
      <TemplateDialogs templates={templates} />
    </div>
  );
}
