import { useState, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import { defaultStandard, getStandard } from "@/lib/standards/registry";
import { pageDimensions } from "@/lib/standards/page";
import type { PageNumberFormat } from "@/lib/standards/page-number";
import type { EditableField } from "./Editor";
import { measureLayout } from "./measure";
import { readImage } from "./read-image";
import type { LetterContent, LetterDocument } from "./types";
import { useLetterFont } from "./useLetterFont";
import { useSnippets } from "./useSnippets";

const EMPTY_FIELDS = { returnAddress: "", address: "", infoBlock: "", subject: "", body: "" };

const today = () =>
  new Date().toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });

/** The letter being written: Standard, Page size, Fields, Logo, Letter font, Page number and Snippets. */
export function useLetter(paperRef: RefObject<HTMLDivElement | null>) {
  const { t } = useTranslation();
  const [standardId, setStandardId] = useState(defaultStandard().id);
  const [date, setDate] = useState(today);
  const [logo, setLogo] = useState<string | null>(null);
  const [pageNumber, setPageNumber] = useState<PageNumberFormat | null>(null);
  const snippets = useSnippets();
  const font = useLetterFont();
  const standard = getStandard(standardId);
  const page = pageDimensions(standard);

  const content: LetterContent = { ...EMPTY_FIELDS, ...snippets.values, date, logo };

  const setField = (field: EditableField, value: string) =>
    field === "date" ? setDate(value) : snippets.setValues((prev) => ({ ...prev, [field]: value }));

  const setLogoFile = (file: File) => readImage(file, setLogo);

  /** Measures the Editor once every font it uses has loaded. */
  const measure = async (): Promise<LetterDocument> => {
    await document.fonts.ready;
    const layout = measureLayout(paperRef.current!, page.height);
    const numbered = pageNumber && { format: pageNumber, word: t("pageWord") };
    return { standard, layout, logo, font: font.font, pageNumber: numbered };
  };

  return {
    standard,
    page,
    standardId,
    setStandardId,
    content,
    setField,
    setLogoFile,
    font,
    pageNumber,
    setPageNumber,
    snippets,
    measure,
  };
}
