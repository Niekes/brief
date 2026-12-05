import { useState } from "react";
import { useTranslation } from "react-i18next";
import { DownloadIcon, Loader2Icon } from "lucide-react";
import { AppButton } from "@/components/app-button";
import { AppDialog } from "@/components/app-dialog";
import { AppInput } from "@/components/app-input";
import { AppReveal } from "@/components/app-reveal";
import { REPO_URL, SPONSOR_URL } from "@/lib/links";
import type { TextZoneId } from "@/lib/standards/types";
import { useLetterPdf } from "./useLetterPdf";
import type { LetterDocument } from "./types";

export interface ExportDialogProps {
  /** The letter to export; null keeps the dialog closed. */
  doc: LetterDocument | null;
  onClose: () => void;
  overflow: TextZoneId[];
}

// shortcut: KB only, so a PDF with a large logo reads e.g. "4200 KB"; add MB once such letters are common.
const fileSize = (bytes: number) => `${Math.max(1, Math.round(bytes / 1e3))} KB`;

/** Saves the PDF through a download link, under the name the writer chose. */
function downloadPdf(bytes: Uint8Array, name: string) {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/pdf" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${name}.pdf`;
  a.click();
  URL.revokeObjectURL(url);
}

/** The first page as a thumbnail, with the page count and file size below it. */
function FirstPage({
  bytes,
  pages,
  error,
}: {
  bytes: Uint8Array | undefined;
  pages: HTMLCanvasElement[] | undefined;
  error: string | undefined;
}) {
  const { t } = useTranslation();
  const first = pages?.[0];
  return (
    <figure className="grid gap-1">
      {/* The PDF is white whatever the theme; the fade hides where the page goes on. */}
      <AppReveal loading={!first && !error}>
        <div
          role={first && "img"}
          aria-label={first && t("firstPage")}
          ref={(el) => first && el?.replaceChildren(first)}
          className={`h-56 overflow-hidden rounded-md border bg-white text-black mask-b-from-40% [&>canvas]:w-full ${first || error ? "" : "paper-loading"}`}
        />
      </AppReveal>
      {bytes && (
        <figcaption className="text-center text-xs text-muted-foreground tabular-nums">
          {pages && `${t("pages", { count: pages.length })} · `}
          {fileSize(bytes.length)}
        </figcaption>
      )}
      {/* Dark mode only darkens the Editor; say so where the white page shows. */}
      <p className="hidden text-center text-xs text-muted-foreground dark:block">
        {t("darkPaperNote")}
      </p>
    </figure>
  );
}

/** A thank-you with a link to star the repository and one to sponsor it. */
function SponsorNote() {
  const { t } = useTranslation();
  return (
    // Both links carry a border, the star's a clear one, so they stand equally tall.
    <div className="flex flex-wrap items-center gap-2 rounded-md bg-muted p-3 text-sm">
      <span className="flex-1">💜 {t("enjoying")}</span>
      <a
        className="rounded-md border border-transparent px-2 py-1 text-xs font-medium hover:bg-(--hover) outline-hidden focus-visible:ring-3 focus-visible:ring-ring/50"
        href={REPO_URL}
        target="_blank"
        rel="noopener"
      >
        ⭐ {t("star")}
      </a>
      {/* The GitHub Sponsors pink. */}
      <a
        className="rounded-md border border-[#EA4AAA] px-2 py-1 text-xs font-medium text-[#EA4AAA] hover:bg-[#EA4AAA] hover:text-white outline-hidden focus-visible:ring-3 focus-visible:ring-ring/50"
        href={SPONSOR_URL}
        target="_blank"
        rel="noopener"
      >
        {t("sponsor")}
      </a>
    </div>
  );
}

/** The file name, typed without ".pdf"; Enter saves. */
function FileNameForm({
  fileName,
  onChange,
  onSubmit,
}: {
  fileName: string;
  onChange: (name: string) => void;
  onSubmit: () => void;
}) {
  const { t } = useTranslation();
  return (
    <form
      className="flex items-center gap-1"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      <div className="flex-1">
        <AppInput label={t("fileName")} value={fileName} onChange={onChange} />
      </div>
      <span className="text-sm text-muted-foreground">.pdf</span>
    </form>
  );
}

/** Warns of Fields in Overflow and of a PDF that could not be made. */
function Problems({ overflow, error }: { overflow: TextZoneId[]; error: string | undefined }) {
  const { t } = useTranslation();
  return (
    <>
      {overflow.length ? (
        <p className="text-sm text-destructive">
          {t("overflow", { fields: overflow.map((id) => t(`field.${id}`)).join(", ") })}
        </p>
      ) : null}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {t("exportError", { message: error })}
        </p>
      )}
    </>
  );
}

/** The Export: renders the letter once, shows its first page and saves it under the chosen name. */
export function ExportDialog({ doc, onClose, overflow }: ExportDialogProps) {
  const { t } = useTranslation();
  // Kept between exports: the dialog stays mounted while closed.
  const [fileName, setFileName] = useState("brief");
  // One pixel per pt: a thumbnail needs no more, and every page is drawn only for the count.
  const { bytes, pages, error } = useLetterPdf(doc, 1);
  const name = fileName
    .trim()
    .replace(/\.pdf$/i, "")
    .trim();

  const save = () => {
    if (!bytes || !name) return;
    downloadPdf(bytes, name);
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
      <FirstPage bytes={bytes} pages={pages} error={error} />

      <FileNameForm fileName={fileName} onChange={setFileName} onSubmit={save} />

      {/* Only a PDF that could not be made matters here; a missing thumbnail does not. */}
      <Problems overflow={overflow} error={bytes ? undefined : error} />

      <SponsorNote />
    </AppDialog>
  );
}
