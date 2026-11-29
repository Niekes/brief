import { useCallback, useState } from "react";
import type { LetterDocument } from "./types";
import { renderLetterToBytes } from "./render";

export function useLetterExport() {
  const [status, setStatus] = useState("");

  const exportPdf = useCallback(async (doc: () => Promise<LetterDocument>) => {
    setStatus("Generiere PDF…");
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
      setStatus("Fertig.");
    } catch (e) {
      setStatus(`Fehler: ${String(e)}`);
    }
  }, []);

  return { status, exportPdf };
}
