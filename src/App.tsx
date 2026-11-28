import { useMemo, useState } from "react";
import { defaultStandard, getStandard } from "@/lib/standards/registry";
import type { LetterDocument } from "@/features/letter/types";
import { readImage } from "@/features/letter/read-image";
import { usePdfPreview } from "@/features/letter/usePdfPreview";
import { useSnippets } from "@/features/letter/useSnippets";
import { useLetterExport } from "@/features/letter/useLetterExport";
import { ExportPanel } from "@/features/letter/ExportPanel";
import { LetterFields } from "@/features/letter/LetterFields";
import { Toolbar } from "@/features/letter/Toolbar";
import { Preview } from "@/features/letter/Preview";

const today = () =>
  new Date().toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });

export default function App() {
  const [standardId, setStandardId] = useState(defaultStandard().id);
  const [fileName, setFileName] = useState("brief");
  const [date, setDate] = useState(today);
  const [logo, setLogo] = useState<string | null>(null);

  const { values, setValues, snippetKeys, save, load } = useSnippets();
  const standard = getStandard(standardId);

  const letterDoc = useMemo<LetterDocument>(
    () => ({
      standardId,
      standard,
      content: {
        returnAddress: values.returnAddress ?? "",
        address: values.address ?? "",
        infoBlock: values.infoBlock ?? "",
        subject: values.subject ?? "",
        body: values.body ?? "",
        date,
        logo,
      },
      fileName,
    }),
    [standardId, standard, values, date, logo, fileName],
  );

  const { bytes: previewBytes, overflow, loading, error: previewError } = usePdfPreview(letterDoc);
  const { status, exportPdf } = useLetterExport(letterDoc);

  return (
    <div className="mx-auto max-w-4xl p-4">
      <h1 className="mb-4 text-2xl font-bold">brief</h1>
      <Toolbar
        standardId={standardId}
        onStandardChange={setStandardId}
        fileName={fileName}
        onFileNameChange={setFileName}
        date={date}
        onDateChange={setDate}
        onImage={(file) => readImage(file, setLogo)}
      />
      <LetterFields
        values={values}
        setValues={setValues}
        snippetKeys={snippetKeys}
        save={save}
        load={load}
      />
      <ExportPanel status={status} onExport={() => void exportPdf()} />
      {loading ? (
        <p className="mt-2 text-sm text-muted-foreground">Vorschau wird generiert…</p>
      ) : null}
      {previewError ? <p className="mt-2 text-sm text-destructive">{previewError}</p> : null}
      <div className="mt-4">
        <Preview bytes={previewBytes} standard={standard} overflow={overflow} />
      </div>
    </div>
  );
}
