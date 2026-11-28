import { useEffect, useRef, useState } from "react";
import type { TextZoneId } from "@/lib/standards/types";
import type { LetterDocument } from "./types";
import { findOverflows, renderLetterToBytes } from "./render";

export interface UsePdfPreviewResult {
  bytes: Uint8Array | null;
  overflow: TextZoneId[];
  loading: boolean;
  error: string | null;
}

export function usePdfPreview(doc: LetterDocument, delay = 300): UsePdfPreviewResult {
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [overflow, setOverflow] = useState<TextZoneId[]>([]);
  const [loading, setLoading] = useState(false);
  const [failure, setFailure] = useState<{ doc: LetterDocument; message: string } | null>(null);
  const requestId = useRef(0);

  useEffect(() => {
    const id = ++requestId.current;
    const timer = setTimeout(() => {
      setLoading(true);
      void (async () => {
        try {
          const result = await renderLetterToBytes(doc);
          const overflowing = await findOverflows(doc);
          if (requestId.current !== id) return;
          setBytes(result);
          setOverflow(overflowing);
        } catch (e) {
          if (requestId.current !== id) return;
          setBytes(null);
          setOverflow([]);
          setFailure({ doc, message: String(e) });
        } finally {
          if (requestId.current === id) setLoading(false);
        }
      })();
    }, delay);
    return () => {
      clearTimeout(timer);
    };
  }, [doc, delay]);

  // Derive the error from the current doc so a stale failure is never shown
  // while a new render is pending.
  const error = failure?.doc === doc ? failure.message : null;

  return { bytes, overflow, loading, error };
}
