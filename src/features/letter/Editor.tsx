import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type Ref,
} from "react";
import { useTranslation } from "react-i18next";
import { AppButton } from "@/components/app-button";
import { pickFile } from "@/lib/files/pick-file";
import {
  FIXED_ZONES,
  pageDimensions,
  type LetterStandard,
  type TextZoneId,
  type Zone,
} from "@/lib/standards/types";
import { FIELDS } from "./fields";
import { fontStack } from "@/lib/fonts/inter";
import { PX_PER_MM } from "@/lib/standards/types";
import { bodyGaps, lineHeightMm, type Gap } from "./page-breaks";
import type { LetterContent } from "./types";

const mm = (value: number) => `${value}mm`;

export type EditableField = TextZoneId | "date";

export interface EditorProps {
  standard: LetterStandard;
  content: LetterContent;
  onChange: (field: EditableField, value: string) => void;
  onLogo: (file: File) => void;
  hasLetterFont: boolean;
  showGuides: boolean;
  /** The page column, from which the PDF's lines are measured. */
  paperRef: Ref<HTMLDivElement>;
  /** Hears which fixed Fields are in Overflow, whenever that changes. */
  onOverflow?: (fields: TextZoneId[]) => void;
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
    ...FIELDS.map((id): [TextZoneId, Zone] => [id, standard.zones[id]]),
  ];
  return guides.map(([id, zone]) => (
    <div
      key={id}
      data-testid={`guide-${id}`}
      className="pointer-events-none absolute border border-primary text-[8px] leading-none text-primary"
      style={{ ...placed(zone), height: mm(zone.height) }}
    >
      {/* Top-right, where left-aligned field text rarely reaches. */}
      <span className="absolute top-0 right-0 bg-white/70 px-0.5">{t(`field.${id}`)}</span>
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
  return overflow.map((id) => (
    <div
      key={id}
      data-testid={`overflow-${id}`}
      className="pointer-events-none absolute bg-destructive/30"
      style={{ ...placed(standard.zones[id]), height: mm(standard.zones[id].height) }}
    />
  ));
}

function fieldStyle(standard: LetterStandard, id: EditableField): CSSProperties {
  const zone = standard.zones[id === "date" ? "infoBlock" : id];
  return {
    fontSize: `${zone.fontSize}pt`,
    lineHeight: `${standard.lineHeight}pt`,
    minHeight: `${standard.lineHeight}pt`,
    fontWeight: id === "subject" ? 700 : 400,
    ...(id === "infoBlock" && {
      "--first-line-size": `${standard.zones.returnAddress.fontSize}pt`,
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
  return (
    // Keyboard users reach the same action through the centred button.
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
    <div
      className="group absolute cursor-pointer"
      style={{ ...placed(zone), height: mm(zone.height) }}
      onClick={(e) => (e.target as Element).closest("button") || pick()}
    >
      {logo ? (
        <img alt={t("logo")} src={logo} className="size-full object-contain object-right-top" />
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

/** Puts the caret at the end of a Field's text. */
function caretToEnd(field: HTMLElement) {
  field.focus();
  const selection = getSelection()!;
  selection.selectAllChildren(field);
  selection.collapseToEnd();
}

/**
 * Steers a click on the paper to the right Field. Below a Field's text the caret goes to the end
 * of it. On the bare paper in the Body's column, below the Body's top, it goes to the Body: into a
 * Page break to the nearest line, below the text to its end. Anywhere else, including the last
 * page's bottom margin, the click changes nothing, so the focused Field keeps the caret.
 */
function clickPaper(
  e: MouseEvent<HTMLElement>,
  standard: LetterStandard,
  gaps: Gap[],
  bodyZone: HTMLElement,
) {
  const target = e.target as Element;
  const field = target.closest<HTMLElement>("[contenteditable]");
  if (field) {
    // Chrome does this itself only on macOS; elsewhere it keeps the click's x on the last line.
    const text = document.createRange();
    text.selectNodeContents(field);
    if (e.clientY > text.getBoundingClientRect().bottom) {
      e.preventDefault();
      caretToEnd(field);
    }
    return;
  }
  if (target.closest("button")) return;
  e.preventDefault();
  const body = bodyZone.firstElementChild as HTMLElement;
  const box = body.getBoundingClientRect();
  if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top) return;

  const atMm = (e.clientY - box.top) / PX_PER_MM;
  const gap = gaps.find(({ start, end }) => atMm >= start && atMm < end);
  // The last gap runs into the last page's bottom margin, which is not a Page break.
  const lastMarginMm = gaps.at(-1)!.end - standard.margins.top - standard.margins.bottom;
  if (atMm >= lastMarginMm) return;
  const half = lineHeightMm(standard) / 2;
  const yMm = gap ? (atMm - gap.start < gap.end - atMm ? gap.start - half : gap.end + half) : atMm;
  const caret = document.caretPositionFromPoint(e.clientX, box.top + yMm * PX_PER_MM);

  if (caret && yMm * PX_PER_MM < box.height) {
    body.focus();
    getSelection()!.collapse(caret.offsetNode, caret.offset);
  } else {
    caretToEnd(body);
  }
}

/** The page-true view of the letter: every Field is typed into its Zone (docs/adr/0003). */
export function Editor({
  standard,
  content,
  onChange,
  onLogo,
  hasLetterFont,
  showGuides,
  paperRef,
  onOverflow,
}: EditorProps) {
  const { t } = useTranslation();
  const page = pageDimensions(standard);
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
      const over = FIXED_ZONES.filter(
        (id) => zones.get(id)!.offsetHeight > standard.zones[id].height * PX_PER_MM + 0.5,
      );
      setOverflow((prev) => (prev.join() === over.join() ? prev : over));
    };
    const observer = new ResizeObserver(check);
    for (const el of zoneRefs.current.values()) observer.observe(el);
    return () => observer.disconnect();
  }, [standard, gaps]);

  useEffect(() => onOverflow?.(overflow), [overflow, onOverflow]);

  const field = (id: EditableField) => (
    <Editable
      key={id}
      label={id === "date" ? t("date") : t(`field.${id}`)}
      value={content[id]}
      onChange={(value) => onChange(id, value)}
      style={fieldStyle(standard, id)}
    />
  );
  const zoneRef = (id: TextZoneId) => (el: HTMLElement | null) => {
    if (el) zoneRefs.current.set(id, el);
    else zoneRefs.current.delete(id);
  };

  return (
    <>
      {overflow.length ? (
        <p role="alert" className="mb-2 text-sm text-destructive">
          {t("overflow", { fields: overflow.map((id) => t(`field.${id}`)).join(", ") })}
        </p>
      ) : null}
      <div className="max-w-full overflow-x-auto">
        {/* Only steers mouse clicks to a Field; the keyboard reaches every Field by Tab. */}
        {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions */}
        <div
          ref={paperRef}
          // clip, not hidden: a hidden box can still be scrolled to the caret, which shifts every
          // line against the page and breaks the measurement.
          data-testid="paper"
          className="relative overflow-clip border bg-white text-black"
          onMouseDown={(e) => clickPaper(e, standard, gaps, zoneRefs.current.get("body")!)}
          style={{
            width: mm(page.width),
            height: mm(page.height * pages),
            fontFamily: fontStack(hasLetterFont),
            // The theme tracks the UI tighter; the PDF sets no tracking, so the paper must not either.
            letterSpacing: 0,
          }}
        >
          {Array.from({ length: pages - 1 }, (_, i) => (
            <div
              key={i}
              data-testid="page-break"
              className="absolute inset-x-0 border-t border-dotted border-gray-400"
              style={{ top: mm(page.height * (i + 1)) }}
            />
          ))}
          {standard.marks.map((mark) => (
            <div
              key={mark.y}
              className="absolute bg-[#999]"
              style={{
                ...placed({ x: mark.x, y: mark.y, width: mark.length, height: 0 }),
                height: "0.2mm",
              }}
            />
          ))}
          <Letterhead zone={standard.letterhead} logo={content.logo} onLogo={onLogo} />
          {/* Before the Fields, so a focused Field's ring paints over the Guide's border. */}
          {showGuides ? <Guides standard={standard} /> : null}
          {FIXED_ZONES.map((id) => (
            <div
              key={id}
              ref={zoneRef(id)}
              data-testid={`zone-${id}`}
              // The last Field takes the Zone's empty rest, so a click anywhere in the Zone lands in it.
              className="flex flex-col [&>:last-child]:grow"
              style={{ ...placed(standard.zones[id]), minHeight: mm(standard.zones[id].height) }}
            >
              {field(id)}
              {id === "infoBlock" ? field("date") : null}
            </div>
          ))}
          <div style={placed(standard.zones.body)}>
            <GapFloats gaps={gaps} />
            <div ref={zoneRef("body")}>{field("body")}</div>
          </div>
          <OverflowMarks standard={standard} overflow={overflow} />
        </div>
      </div>
    </>
  );
}
