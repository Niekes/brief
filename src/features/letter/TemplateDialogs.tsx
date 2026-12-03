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

/** Names the letter and keeps it as a Template. */
function SaveDialog({ templates }: { templates: Templates }) {
  const { t } = useTranslation();
  const [name, setName] = useState("");
  const trimmed = name.trim();
  const exists = templates.names.includes(trimmed);
  const save = () => trimmed && void templates.save(trimmed);
  return (
    <AppDialog
      open={templates.saving}
      onOpenChange={templates.setSaving}
      icon={<FileTextIcon aria-hidden />}
      title={t("saveTemplateTitle")}
      description={t("saveTemplateDescription")}
      actions={
        <>
          <AppButton variant="secondary" onClick={() => templates.setSaving(false)}>
            {t("cancel")}
          </AppButton>
          <AppButton disabled={!trimmed} onClick={save}>
            {exists ? t("replace") : t("save")}
          </AppButton>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <AppInput label={t("templateName")} value={name} onChange={setName} />
      </form>
      {exists && <p className="text-sm text-muted-foreground">{t("templateExists")}</p>}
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
