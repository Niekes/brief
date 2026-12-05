import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
  type Ref,
} from "react";
import { useTranslation } from "react-i18next";
import { AppButton } from "@/components/app-button";
import { pickFile } from "@/lib/files/pick-file";
import type { LetterStandard, TextZone, TextZoneId, Zone } from "@/lib/standards/types";
import { fixedZones, headingSize } from "@/lib/standards/zones";
import { pageDimensions } from "@/lib/standards/page";
import {
  pageNumberParts,
  pageNumberStyle,
  pageNumberZone,
  type PageNumberFormat,
} from "@/lib/standards/page-number";
import { fontStack } from "@/lib/fonts";
import { PX_PER_MM } from "@/lib/standards/units";
import { bodyGaps, type Gap } from "./page-breaks";
import { clickPaper } from "./click-paper";
import type { LetterContent } from "./types";

const mm = (value: number) => `${value}mm`;

export interface EditorProps {
  standard: LetterStandard;
  content: LetterContent;
  onChange: (field: TextZoneId, value: string) => void;
  onLogo: (file: File) => void;
  hasLetterFont: boolean;
  showGuides: boolean;
  /** How the Page number reads; null shows none. */
  pageNumber: PageNumberFormat | null;
  /** The page column, from which the PDF's lines are measured. */
  paperRef: Ref<HTMLDivElement>;
  /** Hears which fixed Fields are in Overflow, whenever that changes. */
  onOverflow?: (fields: TextZoneId[]) => void;
  /** How saving the Draft went, shown small above the paper; null shows nothing. */
  saveStatus?: keyof typeof SAVE_STATUS | null;
}

interface EditableProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  style: CSSProperties;
}

/** A plain-text Field the writer types into directly; only outside changes are written back. */
function Editable({ label, value, onChange, style }: EditableProps) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    // Rewriting the text on every keystroke would throw the caret to the start.
    if (ref.current!.innerText !== value) ref.current!.textContent = value;
  }, [value]);
  return (
    <div
      ref={ref}
      // A textarea cannot flow around the Page break floats, so the Field is an editable div.
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="textbox"
      aria-label={label}
      aria-multiline
      tabIndex={0}
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      onInput={(e) => onChange(e.currentTarget.innerText)}
      // Input's focus ring without its border: a border would shift the text off the PDF's.
      // Square corners: a rounded corner also rounds where clicks land, so they miss the Field.
      // The Info block heading's size arrives as --first-line-size; every other Field leaves it unset.
      // shortcut: ::first-line covers only the first visual line, so a heading that wraps drops back
      // to the Info block's size; give the heading its own Field if long headings matter.
      className="outline-none first-line:[font-size:var(--first-line-size,1em)] focus-visible:ring-[3px] focus-visible:ring-ring/50"
      style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", ...style }}
    />
  );
}

const placed = ({ x, y, width }: Zone): CSSProperties => ({
  position: "absolute",
  left: mm(x),
  top: mm(y),
  width: mm(width),
});

/** Outlines of the zones in the theme's primary colour; they let clicks through to the Fields beneath. */
function Guides({ standard }: { standard: LetterStandard }) {
  const { t } = useTranslation();
  const guides: Array<[TextZoneId | "letterhead", Zone]> = [
    ["letterhead", standard.letterhead],
    ...fixedZones(standard),
    ["body", standard.zones.body],
  ];
  return guides.map(([id, zone]) => (
    <div
      key={id}
      data-testid={`guide-${id}`}
      className="pointer-events-none absolute border border-primary text-[8px] leading-none text-primary"
      style={{ ...placed(zone), height: mm(zone.height) }}
    >
      {/* Top-right, where left-aligned field text rarely reaches. */}
      <span className="absolute top-0 right-0 bg-card/70 px-0.5">{t(`field.${id}`)}</span>
    </div>
  ));
}

/** A red fill on every Zone in Overflow, whether the Guides are on or off. */
function OverflowMarks({
  standard,
  overflow,
}: {
  standard: LetterStandard;
  overflow: TextZoneId[];
}) {
  return fixedZones(standard)
    .filter(([id]) => overflow.includes(id))
    .map(([id, zone]) => (
      <div
        key={id}
        data-testid={`overflow-${id}`}
        className="pointer-events-none absolute bg-destructive/30"
        style={{ ...placed(zone), height: mm(zone.height) }}
      />
    ));
}

function fieldStyle(standard: LetterStandard, id: TextZoneId, zone: TextZone): CSSProperties {
  return {
    fontSize: `${zone.fontSize}pt`,
    lineHeight: `${standard.lineHeight}pt`,
    minHeight: `${standard.lineHeight}pt`,
    fontWeight: id === "subject" ? 700 : 400,
    ...(id === "infoBlock" && {
      "--first-line-size": `${headingSize(standard)}pt`,
    }),
  };
}

/**
 * Floats that push the Body's lines over each Page break: a zero-width post holds the gap at
 * its height, and a full-width block below it leaves no room for a line beside it.
 */
function GapFloats({ gaps }: { gaps: Gap[] }) {
  return gaps.map((gap, i) => (
    <div key={i} aria-hidden>
      <div
        style={{
          float: "right",
          clear: "right",
          width: 0,
          height: mm(gap.start - (i ? gaps[i - 1]!.end : 0)),
        }}
      />
      <div
        style={{ float: "right", clear: "right", width: "100%", height: mm(gap.end - gap.start) }}
      />
    </div>
  ));
}

/** The Letterhead shows the Logo; a click anywhere in it picks a new one. */
function Letterhead({
  zone,
  logo,
  onLogo,
}: {
  zone: Zone;
  logo: string | null;
  onLogo: (file: File) => void;
}) {
  const { t } = useTranslation();
  const pick = () => pickFile("image/jpeg,image/png,image/svg+xml", onLogo);
  // The Logo's own size, so dark paper can put a white plate behind exactly the drawn image.
  const [logoSize, setLogoSize] = useState<{ src: string; width: number; height: number }>();
  const sized = logoSize?.src === logo && logoSize.width && logoSize.height ? logoSize : null;
  // The PDF's contain fit: the largest scale at which the whole Logo fits the Letterhead.
  const scale = sized ? Math.min(zone.width / sized.width, zone.height / sized.height) : 0;
  return (
    // Keyboard users reach the same action through the centred button.
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
    <div
      className="group absolute cursor-pointer"
      style={{ ...placed(zone), height: mm(zone.height) }}
      onClick={(e) => (e.target as Element).closest("button") || pick()}
    >
      {logo ? (
        <img
          alt={t("logo")}
          src={logo}
          onLoad={(e) =>
            setLogoSize({
              src: logo,
              width: e.currentTarget.naturalWidth,
              height: e.currentTarget.naturalHeight,
            })
          }
          // shortcut: until its size is known (or an SVG has none) the plate covers the whole
          // Letterhead; read an SVG's viewBox if those Logos turn out common.
          className={`dark:bg-white ${sized ? "absolute top-0 right-0" : "size-full object-contain object-right-top"}`}
          style={
            sized ? { width: mm(sized.width * scale), height: mm(sized.height * scale) } : undefined
          }
        />
      ) : null}
      <div
        className={`absolute inset-0 flex items-center justify-center ${logo ? "opacity-0 group-hover:opacity-100 focus-within:opacity-100" : ""}`}
      >
        <AppButton variant="ghost" onClick={pick}>
          {logo ? t("changeLogo") : t("chooseLogo")}
        </AppButton>
      </div>
    </div>
  );
}

/**
 * Watches every Zone's height: the Body's tells how many pages the letter takes, the fixed Zones'
 * tell which Fields are in Overflow.
 */
function useZones(standard: LetterStandard) {
  const [pages, setPages] = useState(1);
  const [overflow, setOverflow] = useState<TextZoneId[]>([]);
  const zoneRefs = useRef(new Map<TextZoneId, HTMLElement>());
  // One gap more than there are page breaks, so the next line already knows where to go.
  const gaps = useMemo(() => bodyGaps(standard, pages), [standard, pages]);

  useLayoutEffect(() => {
    const check = () => {
      const zones = zoneRefs.current;
      const bodyHeight = zones.get("body")!.offsetHeight / PX_PER_MM;
      setPages(1 + gaps.filter((gap) => gap.start < bodyHeight).length);
      const over = fixedZones(standard)
        .filter(([id, zone]) => zones.get(id)!.offsetHeight > zone.height * PX_PER_MM + 0.5)
        .map(([id]) => id);
      setOverflow((prev) => (prev.join() === over.join() ? prev : over));
    };
    const observer = new ResizeObserver(check);
    for (const el of zoneRefs.current.values()) observer.observe(el);
    return () => observer.disconnect();
  }, [standard, gaps]);

  const zoneRef = (id: TextZoneId) => (el: HTMLElement | null) => {
    if (el) zoneRefs.current.set(id, el);
    else zoneRefs.current.delete(id);
  };
  return { pages, gaps, overflow, zoneRefs, zoneRef };
}

/** The dotted line at each Page break and the Standard's fold and punch marks. */
function PaperMarks({ standard, pages }: { standard: LetterStandard; pages: number }) {
  const page = pageDimensions(standard);
  return (
    <>
      {Array.from({ length: pages - 1 }, (_, i) => (
        <div
          key={i}
          data-testid="page-break"
          className="absolute inset-x-0 border-t border-dotted border-gray-400 dark:border-muted-foreground"
          style={{ top: mm(page.height * (i + 1)) }}
        />
      ))}
      {standard.marks.map((mark) => (
        <div
          key={mark.y}
          className="absolute bg-[#999] dark:bg-muted-foreground"
          style={{
            ...placed({ x: mark.x, y: mark.y, width: mark.length, height: 0 }),
            height: "0.2mm",
          }}
        />
      ))}
    </>
  );
}

/** The Page number in each page's bottom margin, once the letter runs to more than one page. */
function PageNumbers({
  standard,
  pages,
  format,
}: {
  standard: LetterStandard;
  pages: number;
  format: PageNumberFormat | null;
}) {
  const { t } = useTranslation();
  if (!format || pages < 2) return null;
  const zone = pageNumberZone(standard);
  const { height } = pageDimensions(standard);
  return Array.from({ length: pages }, (_, i) => (
    <div
      key={i}
      data-testid="page-number"
      className="pointer-events-none absolute"
      style={{ ...pageNumberStyle(standard), left: mm(zone.x), top: mm(i * height + zone.y) }}
    >
      {pageNumberParts(format, t("pageWord"), i + 1, pages).join("")}
    </div>
  ));
}

/** The sheet, as tall as its pages, with the Page breaks and marks drawn on it. */
function Paper({
  standard,
  pages,
  hasLetterFont,
  paperRef,
  onMouseDown,
  children,
}: {
  standard: LetterStandard;
  pages: number;
  hasLetterFont: boolean;
  paperRef: Ref<HTMLDivElement>;
  onMouseDown: (e: MouseEvent<HTMLElement>) => void;
  children: ReactNode;
}) {
  const page = pageDimensions(standard);
  return (
    <div className="max-w-full overflow-x-auto">
      {/* Only steers mouse clicks to a Field; the keyboard reaches every Field by Tab. */}
      {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions */}
      <div
        ref={paperRef}
        // clip, not hidden: a hidden box can still be scrolled to the caret, which shifts every
        // line against the page and breaks the measurement. Dark with the theme, otherwise black on
        // white like the Preview and the PDF.
        data-testid="paper"
        className="relative overflow-clip border bg-card text-black dark:text-card-foreground"
        onMouseDown={onMouseDown}
        style={{
          width: mm(page.width),
          height: mm(page.height * pages),
          fontFamily: fontStack(hasLetterFont),
          // The theme tracks the UI tighter; the PDF sets no tracking, so the paper must not either.
          letterSpacing: 0,
        }}
      >
        <PaperMarks standard={standard} pages={pages} />
        {children}
      </div>
    </div>
  );
}

/** A fixed Zone, at least as tall as the Standard says, so Overflow shows as a taller box. */
function FixedZone({
  id,
  zone,
  zoneRef,
  children,
}: {
  id: TextZoneId;
  zone: Zone;
  zoneRef: (el: HTMLElement | null) => void;
  children: ReactNode;
}) {
  return (
    <div
      ref={zoneRef}
      data-testid={`zone-${id}`}
      // The last Field takes the Zone's empty rest, so a click anywhere in the Zone lands in it.
      className="flex flex-col [&>:last-child]:grow"
      style={{ ...placed(zone), minHeight: mm(zone.height) }}
    >
      {children}
    </div>
  );
}

/** The same empty sheet index.html shows, so the paper does not vanish while the font loads. */
export function LoadingPaper({ standard }: { standard: LetterStandard }) {
  const { t } = useTranslation();
  const page = pageDimensions(standard);
  return (
    <div
      className="flex max-w-full justify-center border bg-card p-6 paper-loading"
      style={{ width: mm(page.width), height: mm(page.height) }}
    >
      {/* Without motion there is no sheen, so the words show instead. */}
      <output className="h-fit text-sm text-muted-foreground sr-only motion-reduce:not-sr-only">
        {t("letterLoading")}
      </output>
    </div>
  );
}

/** The page-true view of the letter: every Field is typed into its Zone (docs/adr/0003). */
const SAVE_STATUS = { saving: "saving", saved: "saved", failed: "notSaved" } as const;

/** How saving the Draft went, small in the page's top margin, right above the paper's edge. */
function SaveStatus({
  standard,
  status,
}: {
  standard: LetterStandard;
  status: keyof typeof SAVE_STATUS | null;
}) {
  const { t } = useTranslation();
  return (
    // As tall when empty, so the paper does not jump when a status shows.
    <p
      aria-live="polite"
      className="-mt-5 mb-1 h-4 max-w-full text-right text-xs text-muted-foreground"
      style={{ width: mm(pageDimensions(standard).width) }}
    >
      {status && t(SAVE_STATUS[status])}
    </p>
  );
}

export function Editor({
  standard,
  content,
  onChange,
  onLogo,
  hasLetterFont,
  showGuides,
  pageNumber,
  paperRef,
  onOverflow,
  saveStatus,
}: EditorProps) {
  const { t } = useTranslation();
  const { pages, gaps, overflow, zoneRefs, zoneRef } = useZones(standard);

  useEffect(() => onOverflow?.(overflow), [overflow, onOverflow]);

  const field = (id: TextZoneId, zone: TextZone) => (
    <Editable
      key={id}
      label={t(`field.${id}`)}
      value={content[id]}
      onChange={(value) => onChange(id, value)}
      style={fieldStyle(standard, id, zone)}
    />
  );

  return (
    <>
      <SaveStatus standard={standard} status={saveStatus ?? null} />
      {overflow.length ? (
        <p role="alert" className="mb-2 text-sm text-destructive">
          {t("overflow", { fields: overflow.map((id) => t(`field.${id}`)).join(", ") })}
        </p>
      ) : null}
      <Paper
        standard={standard}
        pages={pages}
        hasLetterFont={hasLetterFont}
        paperRef={paperRef}
        onMouseDown={(e) => clickPaper(e, standard, gaps, zoneRefs.current.get("body")!)}
      >
        <Letterhead zone={standard.letterhead} logo={content.logo} onLogo={onLogo} />
        {/* Before the Fields, so a focused Field's ring paints over the Guide's border. */}
        {showGuides ? <Guides standard={standard} /> : null}
        {fixedZones(standard).map(([id, zone]) => (
          <FixedZone key={id} id={id} zone={zone} zoneRef={zoneRef(id)}>
            {field(id, zone)}
          </FixedZone>
        ))}
        <div style={placed(standard.zones.body)}>
          <GapFloats gaps={gaps} />
          <div ref={zoneRef("body")}>{field("body", standard.zones.body)}</div>
        </div>
        <OverflowMarks standard={standard} overflow={overflow} />
        <PageNumbers standard={standard} pages={pages} format={pageNumber} />
      </Paper>
    </>
  );
}
