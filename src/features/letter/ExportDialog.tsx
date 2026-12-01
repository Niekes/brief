import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { DownloadIcon, Loader2Icon } from "lucide-react";
import { AppButton } from "@/components/app-button";
import { AppDialog } from "@/components/app-dialog";
import { AppInput } from "@/components/app-input";
import type { TextZoneId } from "@/lib/standards/types";
import { useLetterPdf } from "./useLetterPdf";
import type { LetterDocument } from "./types";

const REPO_URL = "https://github.com/Niekes/brief";
const SPONSOR_URL = "https://github.com/sponsors/niekes";

export interface ExportDialogProps {
  /** The letter to export; null keeps the dialog closed. */
  doc: LetterDocument | null;
  onClose: () => void;
  overflow: TextZoneId[];
  fileName: string;
  onFileNameChange: (name: string) => void;
}

// shortcut: KB only, so a PDF with a large logo reads e.g. "4200 KB"; add MB once such letters are common.
const fileSize = (bytes: number) => `${Math.max(1, Math.round(bytes / 1e3))} KB`;

/** The Export: renders the letter once, shows its first page and saves it under the chosen name. */
export function ExportDialog({
  doc,
  onClose,
  overflow,
  fileName,
  onFileNameChange,
}: ExportDialogProps) {
  const { t } = useTranslation();
  const { bytes, pages, error } = useLetterPdf(doc);
  const thumbnail = useMemo(() => pages?.[0]?.toDataURL(), [pages]);
  const name = fileName
    .trim()
    .replace(/\.pdf$/i, "")
    .trim();

  const save = () => {
    if (!bytes || !name) return;
    const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/pdf" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${name}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
    onClose();
  };

  return (
    <AppDialog
      open={doc !== null}
      // Without a trigger, the dialog only ever asks to close.
      onOpenChange={onClose}
      icon={<DownloadIcon aria-hidden />}
      title={t("exportTitle")}
      description={t("exportDescription")}
      actions={
        <>
          <AppButton variant="secondary" onClick={onClose}>
            {t("cancel")}
          </AppButton>
          <AppButton disabled={!bytes || !name} onClick={save}>
            {!bytes && !error && <Loader2Icon className="animate-spin" aria-hidden />}
            {t("exportPdf")}
          </AppButton>
        </>
      }
    >
      <figure className="grid gap-1">
        {/* The paper stays white whatever the theme; the fade hides where the page goes on. */}
        <div className="h-56 overflow-hidden rounded-md border bg-white mask-b-from-40%">
          {thumbnail && <img src={thumbnail} alt={t("firstPage")} className="w-full" />}
        </div>
        {bytes && (
          <figcaption className="text-center text-xs text-muted-foreground tabular-nums">
            {pages && `${t("pages", { count: pages.length })} · `}
            {fileSize(bytes.length)}
          </figcaption>
        )}
      </figure>

      <form
        className="flex items-center gap-1"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <div className="flex-1">
          <AppInput label={t("fileName")} value={fileName} onChange={onFileNameChange} />
        </div>
        <span className="text-sm text-muted-foreground">.pdf</span>
      </form>

      {overflow.length ? (
        <p className="text-sm text-destructive">
          {t("overflow", { fields: overflow.map((id) => t(`field.${id}`)).join(", ") })}
        </p>
      ) : null}
      {/* Only a PDF that could not be made matters here; a missing thumbnail does not. */}
      {error && !bytes && (
        <p role="alert" className="text-sm text-destructive">
          {t("exportError", { message: error })}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2 rounded-md bg-muted p-3 text-sm">
        <span className="flex-1">💜 {t("enjoying")}</span>
        <a
          className="rounded-md px-2 py-1 text-xs font-medium hover:bg-accent"
          href={REPO_URL}
          target="_blank"
          rel="noopener"
        >
          ⭐ Star
        </a>
        {/* The GitHub Sponsors pink. */}
        <a
          className="rounded-md border border-[#EA4AAA] px-2 py-1 text-xs font-medium text-[#EA4AAA] hover:bg-[#EA4AAA] hover:text-white"
          href={SPONSOR_URL}
          target="_blank"
          rel="noopener"
        >
          Sponsor
        </a>
      </div>
    </AppDialog>
  );
}
