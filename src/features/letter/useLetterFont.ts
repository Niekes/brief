import { useEffect, useRef, useState } from "react";
import { clearLetterFont, loadLetterFont, saveLetterFont } from "@/lib/storage/letter-font";
import { BUILT_IN_FONTS, letterFonts, type BuiltInFont } from "@/lib/fonts";
import type { LetterFont } from "./types";

/** Loads every face the letter is set in; throws if the browser cannot read one. */
async function loadFaces(next: LetterFont | null): Promise<FontFace[]> {
  const files = await letterFonts(next?.name);
  return Promise.all(
    files.map(({ name, weight, data }) =>
      // The app only passes Built-in fonts: inlined files, each with its weight, never shared memory.
      new FontFace(name, data as BufferSource, { weight: String(weight) }).load(),
    ),
  );
}

/**
 * The Letter font: one for the whole app, kept in the browser across sessions. `ready` stays false
 * until Inter and the Letter font are loaded, so nothing measures the Editor in a fallback font.
 */
export function useLetterFont() {
  const [font, setFont] = useState<LetterFont | null>(null);
  const [ready, setReady] = useState(false);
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
    // A font that fails to load falls back to Inter rather than leaving the Editor blank. Only a
    // name that is no Built-in font, such as a file uploaded before uploads were dropped, is
    // forgotten; a Built-in font that fails once (offline, say) stays the writer's choice.
    void loadLetterFont()
      .then(async (stored) => {
        const name = BUILT_IN_FONTS.find((font) => font === stored?.name);
        if (!name) await clearLetterFont();
        await apply(name ? { name } : null);
      })
      .catch(() => apply(null));
  }, []);

  const choose = async (name: BuiltInFont) => {
    if (name === "Inter") {
      await apply(null);
      await clearLetterFont();
    } else {
      await apply({ name });
      await saveLetterFont({ name });
    }
  };

  return { font, ready, choose };
}
