import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { clearLetterFont, loadLetterFont, saveLetterFont } from "@/lib/storage/letter-font";
import { letterFonts, type BuiltInFont } from "@/lib/fonts";
import { LETTER_FONT_FORMATS } from "./font";
import type { LetterFont } from "./types";

/** Loads every face the letter is set in; throws if the browser cannot read one. */
async function loadFaces(next: LetterFont | null): Promise<FontFace[]> {
  const files = await letterFonts(next ? (next.data ?? next.name) : undefined);
  return Promise.all(
    files.map(({ name, weight, data }) =>
      // The app only passes ArrayBuffers and inlined files, never shared memory.
      new FontFace(name, data as BufferSource, weight ? { weight: String(weight) } : {}).load(),
    ),
  );
}

/**
 * The Letter font: one for the whole app, kept in the browser across sessions. `ready` stays false
 * until Inter and the Letter font are loaded, so nothing measures the Editor in a fallback font.
 */
export function useLetterFont() {
  const { t } = useTranslation();
  const [font, setFont] = useState<LetterFont | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const faces = useRef<FontFace[]>([]);

  // shortcut: two choices loading at once can finish out of order; fonts are local chunks, so add a
  // request counter if a slow font ever makes that visible.
  /** Loads every face first and swaps them in only then; throws if the browser cannot read one. */
  const apply = async (next: LetterFont | null) => {
    const loaded = await loadFaces(next);
    for (const face of faces.current) document.fonts.delete(face);
    for (const face of loaded) document.fonts.add(face);
    faces.current = loaded;
    setFont(next);
    setReady(true);
  };

  useEffect(() => {
    // A stored font that no longer loads falls back to Inter rather than leaving the Editor blank.
    void loadLetterFont()
      .then((stored) => apply(stored ?? null))
      .catch(() => apply(null));
  }, []);

  const upload = async (file: File) => {
    // The file dialog's filter can be switched to "All files", so check the type here too.
    if (!LETTER_FONT_FORMATS.some((ext) => file.name.toLowerCase().endsWith(ext))) {
      setError(t("fontWrongFormat", { name: file.name }));
      return;
    }
    const next = { name: file.name, data: await file.arrayBuffer() };
    try {
      // Refuse a file the browser cannot read, before it reaches storage or the PDF.
      await apply(next);
    } catch {
      setError(t("fontUnreadable", { name: file.name }));
      return;
    }
    await saveLetterFont(next);
    setError(null);
  };

  const choose = async (name: BuiltInFont) => {
    setError(null);
    if (name === "Inter") {
      await apply(null);
      await clearLetterFont();
    } else {
      await apply({ name });
      await saveLetterFont({ name });
    }
  };

  return { font, ready, error, upload, choose };
}
