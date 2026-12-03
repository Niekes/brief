import { useRef, useState, type ReactNode } from "react";
import type { LetterDocument } from "@/features/letter/types";
import type { TextZoneId } from "@/lib/standards/types";
import { useLetter } from "@/features/letter/useLetter";
import { EditorBar } from "@/features/letter/EditorBar";
import { ExportDialog } from "@/features/letter/ExportDialog";
import { Editor } from "@/features/letter/Editor";
import { Preview } from "@/features/letter/Preview";
import { Footer } from "@/features/shell/Footer";
import { Header } from "@/features/shell/Header";

/** The sticky bar over the paper: the app's Header and, as wide as the page, the Editor bar. */
function AppBar({ width, children }: { width: number; children: ReactNode }) {
  return (
    <header className="sticky top-0 z-10 border-b bg-background">
      <Header />
      <div className="border-t px-4 py-2">
        {/* As wide as the page, so the bar lines up with the paper's edges. */}
        <div className="mx-auto max-w-full" style={{ width: `${width}mm` }}>
          {children}
        </div>
      </div>
    </header>
  );
}

export default function App() {
  const [fileName, setFileName] = useState("brief");
  const [showGuides, setShowGuides] = useState(true);
  // The Preview shows the letter as it was when its tab was opened; null shows the Editor.
  const [preview, setPreview] = useState<LetterDocument | null>(null);
  // The letter being exported; null keeps the Export dialog closed.
  const [exporting, setExporting] = useState<LetterDocument | null>(null);
  // Kept from the Editor's last check, so the dialog still knows while the Preview shows.
  const [overflow, setOverflow] = useState<TextZoneId[]>([]);
  const paperRef = useRef<HTMLDivElement>(null);
  const letter = useLetter(paperRef);

  return (
    <div className="flex min-h-screen flex-col bg-muted">
      <AppBar width={letter.page.width}>
        <EditorBar
          previewing={preview !== null}
          onEditor={() => setPreview(null)}
          onPreview={() => void letter.measure().then(setPreview)}
          showGuides={showGuides}
          onToggleGuides={() => setShowGuides((on) => !on)}
          standardId={letter.standardId}
          onStandardChange={letter.setStandardId}
          font={letter.font}
          snippets={letter.snippets}
          onExport={() => void (async () => setExporting(preview ?? (await letter.measure())))()}
        />
      </AppBar>
      <main className="flex flex-1 flex-col items-center p-6">
        {preview ? (
          <Preview doc={preview} />
        ) : !letter.font.ready ? null : (
          <Editor
            standard={letter.standard}
            content={letter.content}
            onChange={letter.setField}
            onLogo={letter.setLogoFile}
            hasLetterFont={letter.font.font !== null}
            showGuides={showGuides}
            paperRef={paperRef}
            onOverflow={setOverflow}
          />
        )}
      </main>
      <Footer width={letter.page.width} />
      <ExportDialog
        doc={exporting}
        onClose={() => setExporting(null)}
        overflow={overflow}
        fileName={fileName}
        onFileNameChange={setFileName}
      />
    </div>
  );
}
