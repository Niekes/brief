import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FileTextIcon } from "lucide-react";
import { AppButton } from "@/components/app-button";
import { AppDialog } from "@/components/app-dialog";
import { AppDraftTabs } from "@/components/app-tabs";
import type { useDrafts } from "./useDrafts";

export interface DraftTabsProps {
  drafts: ReturnType<typeof useDrafts>;
  /** Opens the Editor tab whenever the writer switches, opens or closes a Draft, so it shows. */
  openTab: (tab: "editor") => void;
}

const STATUS = { saving: "saving", saved: "saved", failed: "notSaved" } as const;

/** A tab per Draft, named after its Subject; closing one that holds anything asks first. */
export function DraftTabs({ drafts, openTab }: DraftTabsProps) {
  const { t } = useTranslation();
  // The Draft waiting for the writer to confirm its deletion; null asks nothing.
  const [closing, setClosing] = useState<{ id: string; name: string } | null>(null);
  const tabs = drafts.tabs.map((tab) => ({ ...tab, name: tab.subject || t("newLetter") }));
  const close = (id: string) => {
    openTab("editor");
    drafts.close(id);
    setClosing(null);
  };

  return (
    <>
      <AppDraftTabs
        label={t("drafts")}
        value={drafts.active}
        onValueChange={(id) => {
          openTab("editor");
          drafts.open(id);
        }}
        tabs={tabs.map((tab) => ({
          value: tab.id,
          label: tab.name,
          closeLabel: t("closeDraft", { name: tab.name }),
        }))}
        onClose={(id) => {
          const tab = tabs.find((other) => other.id === id)!;
          if (tab.empty) close(id);
          else setClosing(tab);
        }}
        addLabel={t("newLetter")}
        onAdd={() => {
          openTab("editor");
          drafts.add();
        }}
        status={drafts.status && t(STATUS[drafts.status])}
      />
      <AppDialog
        open={closing !== null}
        onOpenChange={() => setClosing(null)}
        icon={<FileTextIcon aria-hidden />}
        title={t("closeDraftTitle")}
        description={t("closeDraftDescription", { name: closing?.name })}
        actions={
          <>
            <AppButton variant="secondary" onClick={() => setClosing(null)}>
              {t("cancel")}
            </AppButton>
            <AppButton onClick={() => close(closing!.id)}>{t("delete")}</AppButton>
          </>
        }
      >
        {null}
      </AppDialog>
    </>
  );
}
