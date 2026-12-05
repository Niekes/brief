import { useState, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import { getStandard, listStandards, standardFor } from "@/lib/standards/registry";
import { pageDimensions } from "@/lib/standards/page";
import type { PageNumberFormat } from "@/lib/standards/page-number";
import type { TextZoneId } from "@/lib/standards/types";
import { measureLayout } from "./measure";
import { readImage } from "./read-image";
import { EMPTY_FIELDS, type Template } from "./templates";
import type { LetterContent, LetterDocument } from "./types";
import { useDrafts } from "./useDrafts";
import { useLetterFont } from "./useLetterFont";

/** The letter being written: Standard, Page size, Fields, Logo, Letter font and Page number. */
export function useLetter(paperRef: RefObject<HTMLDivElement | null>) {
  const { t, i18n } = useTranslation();
  const [standardId, setStandardId] = useState(() => standardFor(i18n.language).id);
  const [logo, setLogo] = useState<string | null>(null);
  const [pageNumber, setPageNumber] = useState<PageNumberFormat | null>(null);
  const [fields, setFields] = useState(EMPTY_FIELDS);
  // Undefined until a Draft shows, so the Editor waits for the Draft's own font.
  const [fontName, setFontName] = useState<Template["font"]>();
  const font = useLetterFont(fontName);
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
    if (template.font !== undefined) setFontName(template.font);
  };

  /** The whole letter as a Template. */
  const template = (): Template => ({ fields, logo, standardId, pageNumber, font: fontName });
  const drafts = useDrafts(template(), apply);

  const setLogoFile = (file: File) => readImage(file, setLogo);

  /** Measures the Editor once every font it uses has loaded. */
  const measure = async (): Promise<LetterDocument> => {
    await document.fonts.ready;
    const layout = measureLayout(paperRef.current!, page.height);
    const numbered = pageNumber && { format: pageNumber, word: t("pageWord") };
    return { standard, layout, logo, font: font.font, pageNumber: numbered };
  };

  return {
    drafts,
    standard,
    page,
    standardId,
    setStandardId,
    content,
    setField,
    setLogoFile,
    font: { ...font, choose: setFontName },
    pageNumber,
    setPageNumber,
    apply,
    template,
    measure,
  };
}
