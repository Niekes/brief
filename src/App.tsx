import { useRef, useState, type ReactNode } from "react";
import type { LetterDocument } from "@/features/letter/types";
import type { TextZoneId } from "@/lib/standards/types";
import { useLetter } from "@/features/letter/useLetter";
import { EditorBar } from "@/features/letter/EditorBar";
import { ExportDialog } from "@/features/letter/ExportDialog";
import { Editor, LoadingPaper } from "@/features/letter/Editor";
import { Preview } from "@/features/letter/Preview";
import { Footer } from "@/features/shell/Footer";
import { Header } from "@/features/shell/Header";
import { AppTabs, AppTabPanel } from "@/components/app-tabs";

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
  // The Preview measures the letter first, so its tab opens once the measuring is done.
  const openTab = (tab: string) =>
    tab === "preview" ? void letter.measure().then(setPreview) : setPreview(null);
  const previewPanel = preview && <Preview doc={preview} page={letter.page} />;

  return (
    <div className="flex min-h-screen flex-col bg-muted">
      <AppTabs value={preview ? "preview" : "editor"} onValueChange={openTab}>
        <AppBar width={letter.page.width}>
          <EditorBar
            previewing={preview !== null}
            showGuides={showGuides}
            onToggleGuides={() => setShowGuides((on) => !on)}
            letter={letter}
            onExport={() => void (async () => setExporting(preview ?? (await letter.measure())))()}
          />
        </AppBar>
        <main className="flex flex-1 flex-col items-center p-6">
          <AppTabPanel value="preview">{previewPanel}</AppTabPanel>
          <AppTabPanel value="editor">
            {!letter.font.ready || !letter.restored ? (
              <LoadingPaper standard={letter.standard} />
            ) : (
              <Editor
                standard={letter.standard}
                content={letter.content}
                onChange={letter.setField}
                onLogo={letter.setLogoFile}
                hasLetterFont={letter.font.font !== null}
                showGuides={showGuides}
                pageNumber={letter.pageNumber}
                paperRef={paperRef}
                onOverflow={setOverflow}
              />
            )}
          </AppTabPanel>
        </main>
        <Footer width={letter.page.width} />
      </AppTabs>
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
