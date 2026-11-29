import { useRef, useState } from "react";
import { defaultStandard, getStandard } from "@/lib/standards/registry";
import { pageDimensions } from "@/lib/standards/types";
import type { LetterContent, LetterDocument } from "@/features/letter/types";
import { readImage } from "@/features/letter/read-image";
import { measureLayout } from "@/features/letter/measure";
import { useSnippets } from "@/features/letter/useSnippets";
import { useLetterExport } from "@/features/letter/useLetterExport";
import { useLetterFont } from "@/features/letter/useLetterFont";
import { ExportPanel } from "@/features/letter/ExportPanel";
import { SnippetBar } from "@/features/letter/SnippetBar";
import { Toolbar } from "@/features/letter/Toolbar";
import { Editor } from "@/features/letter/Editor";
import { Preview } from "@/features/letter/Preview";
import { ViewBar } from "@/features/letter/ViewBar";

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
    <div className="mx-auto max-w-4xl p-4">
      <h1 className="mb-4 text-2xl font-bold">brief</h1>
      {preview ? null : (
        <>
          <Toolbar
            standardId={standardId}
            onStandardChange={setStandardId}
            fileName={fileName}
            onFileNameChange={setFileName}
            fontName={font.font?.name}
            fontError={font.error}
            onFont={(file) => void font.upload(file)}
            onFontReset={() => void font.reset()}
          />
          <SnippetBar snippetKeys={snippetKeys} save={save} load={load} />
        </>
      )}
      <ViewBar
        previewing={preview !== null}
        onEditor={() => setPreview(null)}
        onPreview={() => void measure().then(setPreview)}
        showGuides={showGuides}
        onToggleGuides={() => setShowGuides((on) => !on)}
      />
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
      <ExportPanel
        status={status}
        onExport={() => void exportPdf(async () => preview ?? (await measure()))}
      />
    </div>
  );
}
