import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import type { LetterDocument } from "./types";
import { renderLetterToBytes } from "./render";

export function useLetterExport() {
  const { t } = useTranslation();
  const [status, setStatus] = useState("");

  const exportPdf = useCallback(
    async (doc: () => Promise<LetterDocument>) => {
      setStatus(t("exporting"));
      try {
        const letter = await doc();
        const bytes = await renderLetterToBytes(letter);
        const blob = new Blob([bytes as BlobPart], { type: "application/pdf" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${letter.fileName}.pdf`;
        a.click();
        URL.revokeObjectURL(url);
        setStatus(t("exported"));
      } catch (e) {
        setStatus(t("exportError", { message: String(e) }));
      }
    },
    [t],
  );

  return { status, exportPdf };
}
