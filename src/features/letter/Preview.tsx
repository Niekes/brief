import { useTranslation } from "react-i18next";
import { AppReveal } from "@/components/app-reveal";
import { useLetterPdf } from "./useLetterPdf";
import type { LetterDocument } from "./types";

export interface PreviewProps {
  doc: LetterDocument;
  /** The Page size of the letter's Standard, in mm. */
  page: { width: number; height: number };
}

/** The exported letter itself, page by page, rendered once per letter it is given. */
export function Preview({ doc, page: { width, height } }: PreviewProps) {
  const { t } = useTranslation();
  const { pages, error } = useLetterPdf(doc);
  if (error) return <p className="mb-2 text-sm text-destructive">{error}</p>;

  return (
    <>
      {/* The sheen shows the wait; without motion there is none, so the words show instead. */}
      {!pages && (
        <output className="mb-2 block text-sm text-muted-foreground sr-only motion-reduce:not-sr-only">
          {t("previewLoading")}
        </output>
      )}
      <div className="flex flex-col items-center gap-4">
        {(pages ?? doc.layout).map((_, i) => (
          // One reveal per page, so no reveal canvas grows past what Safari allows.
          <AppReveal key={i} loading={!pages}>
            {/* White paper of the Page size: blank under a soft sheen while the pdf is drawn, then
                holding its page, so nothing moves when the pages arrive. */}
            <div
              data-testid="preview-page"
              ref={(el) => pages && el?.replaceChildren(pages[i]!)}
              className={`max-w-full border bg-white text-black [&>canvas]:w-full ${pages ? "" : "paper-loading"}`}
              style={{ width: `${width}mm`, aspectRatio: `${width} / ${height}` }}
            />
          </AppReveal>
        ))}
      </div>
    </>
  );
}
