import { useEffect, useRef, useState } from "react";
import { clearLetterFont, loadLetterFont } from "@/lib/storage/letter-font";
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
 * The Letter font brief 0.2 kept for the whole app, which its Drafts were set in; Inter when there
 * is none. One that is no Built-in font, such as a file uploaded before uploads were dropped, is
 * forgotten, so its bytes do not stay in the browser.
 */
export async function legacyFont(): Promise<BuiltInFont> {
  const stored = await loadLetterFont();
  const name = BUILT_IN_FONTS.find((font) => font === stored?.name);
  if (stored && !name) await clearLetterFont();
  return name ?? "Inter";
}

/**
 * Loads the letter's Letter font, undefined until a Draft shows. `ready` stays false until Inter
 * and the Letter font are loaded, so nothing measures the Editor in a fallback font.
 */
export function useLetterFont(name: BuiltInFont | undefined) {
  // The font the Editor is set in, once its faces are loaded.
  const [loaded, setLoaded] = useState<{ font: LetterFont | null }>();
  const faces = useRef<FontFace[]>([]);

  useEffect(() => {
    if (!name) return;
    // Only the newest font swaps its faces in, though an older one finishes loading after it.
    let stale = false;
    const next = name === "Inter" ? null : { name };
    // A font that fails to load (offline, say) is set in Inter for now; the letter keeps its choice.
    void loadFaces(next)
      .then(
        (loadedFaces) => ({ font: next, loadedFaces }),
        async () => ({ font: null, loadedFaces: await loadFaces(null) }),
      )
      .then(({ font, loadedFaces }) => {
        if (stale) return;
        for (const face of faces.current) document.fonts.delete(face);
        for (const face of loadedFaces) document.fonts.add(face);
        faces.current = loadedFaces;
        setLoaded({ font });
      });
    return () => {
      stale = true;
    };
  }, [name]);

  return { font: loaded?.font ?? null, ready: loaded !== undefined };
}
