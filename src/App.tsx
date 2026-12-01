import { useRef, useState } from "react";
import { defaultStandard, getStandard } from "@/lib/standards/registry";
import { pageDimensions } from "@/lib/standards/types";
import type { LetterContent, LetterDocument } from "@/features/letter/types";
import { readImage } from "@/features/letter/read-image";
import { measureLayout } from "@/features/letter/measure";
import { useSnippets } from "@/features/letter/useSnippets";
import { useLetterExport } from "@/features/letter/useLetterExport";
import { useLetterFont } from "@/features/letter/useLetterFont";
import { EditorBar } from "@/features/letter/EditorBar";
import { Editor } from "@/features/letter/Editor";
import { Preview } from "@/features/letter/Preview";
import { Header } from "@/features/shell/Header";

const EMPTY_FIELDS = { returnAddress: "", address: "", infoBlock: "", subject: "", body: "" };

const today = () =>
  new Date().toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });

export default function App() {
  const [standardId, setStandardId] = useState(defaultStandard().id);
  const [fileName, setFileName] = useState("brief");
  const [date, setDate] = useState(today);
  const [logo, setLogo] = useState<string | null>(null);
  const [showGuides, setShowGuides] = useState(true);
  // The Preview shows the letter as it was when its tab was opened; null shows the Editor.
  const [preview, setPreview] = useState<LetterDocument | null>(null);
  const paperRef = useRef<HTMLDivElement>(null);

  const { values, setValues, snippetKeys, save, load } = useSnippets();
  const font = useLetterFont();
  const { status, exportPdf } = useLetterExport();
  const standard = getStandard(standardId);

  const content: LetterContent = { ...EMPTY_FIELDS, ...values, date, logo };

  /** Measures the Editor once every font it uses has loaded. */
  const measure = async (): Promise<LetterDocument> => {
    await document.fonts.ready;
    const layout = measureLayout(paperRef.current!, pageDimensions(standard).height);
    return { standard, layout, logo, font: font.font, fileName };
  };

  return (
    <div className="min-h-screen bg-muted">
      <header className="sticky top-0 z-10 border-b bg-background">
        <Header />
        <div className="border-t px-4 py-2">
          {/* As wide as the page, so the bar lines up with the paper's edges. */}
          <div
            className="mx-auto max-w-full"
            style={{ width: `${pageDimensions(standard).width}mm` }}
          >
            <EditorBar
              previewing={preview !== null}
              onEditor={() => setPreview(null)}
              onPreview={() => void measure().then(setPreview)}
              showGuides={showGuides}
              onToggleGuides={() => setShowGuides((on) => !on)}
              standardId={standardId}
              onStandardChange={setStandardId}
              fileName={fileName}
              onFileNameChange={setFileName}
              fontName={font.font?.name}
              onFont={(file) => void font.upload(file)}
              onFontReset={() => void font.reset()}
              snippetKeys={snippetKeys}
              onSnippetSave={(field) => void save(field)}
              onSnippetLoad={(field, key) => void load(field, key)}
              onExport={() => void exportPdf(async () => preview ?? (await measure()))}
              status={status}
              fontError={font.error}
            />
          </div>
        </div>
      </header>
      <main className="flex flex-col items-center p-6">
        {preview ? (
          <Preview doc={preview} />
        ) : (
          <Editor
            standard={standard}
            content={content}
            onChange={(field, value) =>
              field === "date" ? setDate(value) : setValues((prev) => ({ ...prev, [field]: value }))
            }
            onLogo={(file) => readImage(file, setLogo)}
            hasLetterFont={font.font !== null}
            showGuides={showGuides}
            paperRef={paperRef}
          />
        )}
      </main>
    </div>
  );
}
