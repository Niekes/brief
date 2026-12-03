import { useState, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import { defaultStandard, getStandard, listStandards } from "@/lib/standards/registry";
import { pageDimensions } from "@/lib/standards/page";
import type { PageNumberFormat } from "@/lib/standards/page-number";
import type { TextZoneId } from "@/lib/standards/types";
import { measureLayout } from "./measure";
import { readImage } from "./read-image";
import type { Template } from "./templates";
import type { LetterContent, LetterDocument } from "./types";
import { useLetterFont } from "./useLetterFont";

const EMPTY_FIELDS: Record<TextZoneId, string> = {
  returnAddress: "",
  address: "",
  infoBlock: "",
  subject: "",
  body: "",
};

/** The letter being written: Standard, Page size, Fields, Logo, Letter font and Page number. */
export function useLetter(paperRef: RefObject<HTMLDivElement | null>) {
  const { t } = useTranslation();
  const [standardId, setStandardId] = useState(defaultStandard().id);
  const [logo, setLogo] = useState<string | null>(null);
  const [pageNumber, setPageNumber] = useState<PageNumberFormat | null>(null);
  const [fields, setFields] = useState(EMPTY_FIELDS);
  const font = useLetterFont();
  const standard = getStandard(standardId);
  const page = pageDimensions(standard);

  const content: LetterContent = { ...fields, logo };

  const setField = (field: TextZoneId, value: string) =>
    setFields((prev) => ({ ...prev, [field]: value }));

  /** Sets every part of the letter the Template holds and leaves the rest. */
  const apply = (template: Template) => {
    setFields((prev) => ({ ...prev, ...template.fields }));
    if (template.logo !== undefined) setLogo(template.logo);
    // A Template saved under a Standard brief no longer has keeps the current one.
    if (listStandards().some((s) => s.id === template.standardId)) {
      setStandardId(template.standardId!);
    }
    if (template.pageNumber !== undefined) setPageNumber(template.pageNumber);
  };

  /** The whole letter as a Template, except the Letter font, which belongs to the app. */
  const template = (): Template => ({ fields, logo, standardId, pageNumber });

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
    apply,
    template,
    measure,
  };
}
