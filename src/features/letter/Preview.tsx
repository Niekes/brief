import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { renderPdfPages } from "@/lib/pdf/preview";
import { renderLetterToBytes } from "./render";
import type { LetterDocument } from "./types";

export interface PreviewProps {
  doc: LetterDocument;
}

/** The exported letter itself, page by page, rendered once per letter it is given. */
export function Preview({ doc }: PreviewProps) {
  const { t } = useTranslation();
  const pagesRef = useRef<HTMLDivElement>(null);
  const [result, setResult] = useState<{ doc: LetterDocument; error: string | null } | null>(null);

  useEffect(() => {
    let current = true;
    renderLetterToBytes(doc)
      .then(renderPdfPages)
      .then(
        (canvases) => {
          if (!current) return;
          pagesRef.current!.replaceChildren(...canvases);
          setResult({ doc, error: null });
        },
        (error: unknown) => {
          if (current) setResult({ doc, error: String(error) });
        },
      );
    return () => {
      current = false;
    };
  }, [doc]);

  return (
    <>
      {result?.doc !== doc ? (
        <p className="mb-2 text-sm text-muted-foreground">{t("previewLoading")}</p>
      ) : null}
      {result?.error ? <p className="mb-2 text-sm text-destructive">{result.error}</p> : null}
      <div
        ref={pagesRef}
        data-testid="preview-pages"
        className="flex flex-col items-center gap-4 [&>canvas]:max-w-full [&>canvas]:border"
      />
    </>
  );
}
