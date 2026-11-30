import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { clearLetterFont, loadLetterFont, saveLetterFont } from "@/lib/storage/letter-font";
import { LETTER_FONT_FAMILY } from "@/lib/fonts/inter";
import { LETTER_FONT_FORMATS } from "./font";
import type { LetterFont } from "./types";

/** The Letter font: one for the whole app, kept in the browser across sessions. */
export function useLetterFont() {
  const { t } = useTranslation();
  const [font, setFont] = useState<LetterFont | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void loadLetterFont().then((stored) => stored && setFont(stored));
  }, []);

  useEffect(() => {
    if (!font) return;
    const face = new FontFace(LETTER_FONT_FAMILY, font.data);
    document.fonts.add(face);
    return () => {
      document.fonts.delete(face);
    };
  }, [font]);

  const upload = async (file: File) => {
    // The file dialog's filter can be switched to "All files", so check the type here too.
    if (!LETTER_FONT_FORMATS.some((ext) => file.name.toLowerCase().endsWith(ext))) {
      setError(t("fontWrongFormat", { name: file.name }));
      return;
    }
    const next = { name: file.name, data: await file.arrayBuffer() };
    try {
      // Refuse a file the browser cannot read, before it reaches storage or the PDF.
      await new FontFace(LETTER_FONT_FAMILY, next.data).load();
    } catch {
      setError(t("fontUnreadable", { name: file.name }));
      return;
    }
    await saveLetterFont(next);
    setError(null);
    setFont(next);
  };

  const reset = async () => {
    await clearLetterFont();
    setError(null);
    setFont(null);
  };

  return { font, error, upload, reset };
}
