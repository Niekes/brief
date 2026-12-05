import { useEffect, useState } from "react";
import type { LetterDocument } from "./types";

interface LetterPdf {
  bytes?: Uint8Array | undefined;
  /** Every page drawn by pdf.js; they come after the bytes. */
  pages?: HTMLCanvasElement[];
  /** Why the PDF or its pages could not be made. */
  error?: string;
}

/**
 * Renders the letter's PDF and draws its pages at `scale` (renderPdfPages' default when left out),
 * once per letter it is given; null renders nothing.
 */
export function useLetterPdf(doc: LetterDocument | null, scale?: number): LetterPdf {
  const [result, setResult] = useState<LetterPdf & { doc: LetterDocument }>();

  useEffect(() => {
    if (!doc) return;
    let current = true;
    const fail = (bytes?: Uint8Array) => (error: unknown) =>
      current && setResult({ doc, bytes, error: String(error) });
    // The PDF engine loads when a letter first needs it, so it stays out of the app's start (#17).
    void Promise.all([import("./render"), import("@/lib/pdf/preview")]).then(
      ([{ renderLetterToBytes }, { renderPdfPages }]) =>
        renderLetterToBytes(doc).then((bytes) => {
          if (!current) return;
          setResult({ doc, bytes });
          void renderPdfPages(bytes, scale).then(
            (pages) => current && setResult({ doc, bytes, pages }),
            fail(bytes),
          );
        }, fail()),
      fail(),
    );
    return () => {
      current = false;
    };
  }, [doc, scale]);

  // A result for an earlier letter says nothing about this one; with none, the last one stays
  // so a closing dialog keeps its content while it fades out.
  return !doc || result?.doc === doc ? (result ?? {}) : {};
}
