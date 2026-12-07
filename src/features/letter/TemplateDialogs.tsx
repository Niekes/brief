import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FileTextIcon } from "lucide-react";
import { AppButton } from "@/components/app-button";
import { AppDialog } from "@/components/app-dialog";
import { AppInput } from "@/components/app-input";
import type { useTemplates } from "./useTemplates";

type Templates = ReturnType<typeof useTemplates>;

/** Asks before a Template replaces text the writer typed. */
function ReplaceDialog({ templates }: { templates: Templates }) {
  const { t } = useTranslation();
  const fields = templates.pending.map((id) => t(`field.${id}`)).join(", ");
  return (
    <AppDialog
      open={templates.pending.length > 0}
      onOpenChange={templates.cancel}
      icon={<FileTextIcon aria-hidden />}
      title={t("replaceTitle")}
      description={t("replaceDescription", { fields })}
      actions={
        <>
          <AppButton variant="secondary" onClick={templates.cancel}>
            {t("cancel")}
          </AppButton>
          <AppButton onClick={templates.confirm}>{t("replace")}</AppButton>
        </>
      }
    >
      {null}
    </AppDialog>
  );
}

/** Names the letter and keeps it as a Template, asking first when that name is taken. */
function SaveDialog({ templates }: { templates: Templates }) {
  const { t } = useTranslation();
  const [name, setName] = useState("");
  // The question asked for a name: the saved Template it would replace.
  const [asked, setAsked] = useState<{ name: string; taken: string } | null>(null);
  const trimmed = name.trim();
  // Asking holds only while the name is the one asked about: a new name asks afresh.
  const taken = asked?.name === trimmed ? asked.taken : null;
  // Both steps keep the same field and buttons, so the focus stays put and a second Enter replaces.
  const submit = async () => {
    if (!trimmed) return;
    const existing = taken ?? (await templates.taken(trimmed));
    if (existing === null) return;
    if (existing !== undefined && taken === null)
      return setAsked({ name: trimmed, taken: existing });
    setAsked(null);
    void templates.save(trimmed, existing);
  };
  // Escape too: while asking it goes back to the name.
  const cancel = () => (taken === null ? templates.setSaving(false) : setAsked(null));
  return (
    <AppDialog
      open={templates.saving}
      onOpenChange={cancel}
      icon={<FileTextIcon aria-hidden />}
      title={taken === null ? t("saveTemplateTitle") : t("replaceTemplateTitle", { name: taken })}
      description={taken === null ? t("saveTemplateDescription") : t("replaceTemplateDescription")}
      actions={
        <>
          <AppButton variant="secondary" onClick={cancel}>
            {t("cancel")}
          </AppButton>
          <AppButton disabled={!trimmed} onClick={() => void submit()}>
            {taken === null ? t("save") : t("replace")}
          </AppButton>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <AppInput label={t("templateName")} value={name} onChange={setName} />
      </form>
      {/* The focus stays put, so a screen reader would not hear the new title. */}
      {taken !== null && (
        <p role="alert" className="sr-only">
          {t("replaceTemplateTitle", { name: taken })} {t("replaceTemplateDescription")}
        </p>
      )}
      {templates.error && (
        <p role="alert" className="text-sm text-destructive">
          {t("exportError", { message: templates.error })}
        </p>
      )}
    </AppDialog>
  );
}

export function TemplateDialogs({ templates }: { templates: Templates }) {
  return (
    <>
      <ReplaceDialog templates={templates} />
      <SaveDialog templates={templates} />
    </>
  );
}
