import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useLetterPdf } from "./useLetterPdf";
import type { LetterDocument } from "./types";

export interface PreviewProps {
  doc: LetterDocument;
}

/** The exported letter itself, page by page, rendered once per letter it is given. */
export function Preview({ doc }: PreviewProps) {
  const { t } = useTranslation();
  const pagesRef = useRef<HTMLDivElement>(null);
  const { pages, error } = useLetterPdf(doc);

  useEffect(() => {
    if (pages) pagesRef.current!.replaceChildren(...pages);
  }, [pages]);

  return (
    <>
      {!pages && !error ? (
        <p className="mb-2 text-sm text-muted-foreground">{t("previewLoading")}</p>
      ) : null}
      {error ? <p className="mb-2 text-sm text-destructive">{error}</p> : null}
      <div
        ref={pagesRef}
        data-testid="preview-pages"
        className="flex flex-col items-center gap-4 [&>canvas]:max-w-full [&>canvas]:border"
      />
    </>
  );
}
