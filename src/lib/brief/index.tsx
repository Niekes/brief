import { createElement, type CSSProperties, type ReactNode } from "react";
import { measure, PageNumber, render, TotalPages } from "takumi-pdf";
import { fontStack, letterFonts, type BuiltInFont } from "../fonts";
import { getStandard, listStandards } from "../standards/registry";
import {
  FIXED_ZONES,
  type LetterStandard,
  type TextZone,
  type TextZoneId,
  type Zone,
} from "../standards/types";
import { fixedZones, headingSize } from "../standards/zones";
import {
  PAGE_NUMBER_FORMATS,
  pageNumberParts,
  pageNumberStyle,
  pageNumberZone,
  type PageNumberFormat,
} from "../standards/page-number";
import { pageDimensions } from "../standards/page";
import { PX_PER_MM } from "../standards/units";

export { listStandards };
export type { BuiltInFont, LetterStandard, PageNumberFormat };

/** A letter to render. Every text is plain text; `\n` starts a new line. */
export interface Letter {
  /** A built-in Standard's id (see `listStandards()`) or your own Standard. */
  standard: string | LetterStandard;
  /** Left out under a Standard without a Return address, such as CTT DL Window. */
  returnAddress?: string;
  address?: string;
  infoBlock?: string;
  subject?: string;
  body?: string;
  /** A data URL, or the bytes of a PNG or JPEG. */
  logo?: string | Uint8Array;
  /**
   * The font to set the whole letter in: a Built-in font's name, or the bytes of a TTF, OTF or WOFF2
   * file. Inter is the default and fills in characters the font lacks.
   */
  font?: BuiltInFont | Uint8Array | ArrayBuffer;
  /**
   * Prints a Page number on every page of a letter that runs to more than one page, read as "2/3"
   * (`total`), "Page 2" (`word`) or "2" (`number`). Left out, none.
   */
  pageNumber?: PageNumberFormat;
  /** The word the `word` format prints, such as "Seite". Left out, it is "Page". */
  pageWord?: string;
}

/** Thrown when text does not fit its fixed Zone; nothing is ever cut off silently. */
export class OverflowError extends Error {
  constructor(readonly fields: TextZoneId[]) {
    super(`Text does not fit its zone: ${fields.join(", ")}`);
    this.name = "OverflowError";
  }
}

const TEXT_FIELDS = [...FIXED_ZONES, "body", "pageWord"] as const;
const LOGO_SRC = "brief:logo";
const mm = (value: number) => `${value}mm`;

function textOf(letter: Letter, standard: LetterStandard, id: TextZoneId): ReactNode {
  const text = letter[id] ?? "";
  if (id !== "infoBlock") return text;
  // The Info block heading: its first line, at the Return address's size.
  const end = text.includes("\n") ? text.indexOf("\n") : text.length;
  return (
    <>
      <span style={{ fontSize: `${headingSize(standard)}pt` }}>{text.slice(0, end)}</span>
      {text.slice(end)}
    </>
  );
}

function textStyle(
  standard: LetterStandard,
  id: TextZoneId,
  zone: TextZone,
  family: string,
): CSSProperties {
  return {
    fontFamily: family,
    width: mm(zone.width),
    fontSize: `${zone.fontSize}pt`,
    fontWeight: id === "subject" ? 700 : 400,
    lineHeight: `${standard.lineHeight}pt`,
    whiteSpace: "pre-wrap",
    // Break long e-mail addresses or URLs instead of running past the zone edge.
    overflowWrap: "anywhere",
  };
}

/** Places a page-1 zone; the page content box starts at the top margin. */
const placed = (zone: Zone, standard: LetterStandard): CSSProperties => ({
  position: "absolute",
  left: mm(zone.x),
  top: mm(zone.y - standard.margins.top),
  width: mm(zone.width),
  height: mm(zone.height),
  overflow: "hidden",
});

/** The Page number, from takumi's page counters: a fixed box repeats on every page. */
function pageNumberElement(
  format: PageNumberFormat,
  word: string,
  standard: LetterStandard,
  family: string,
) {
  const style: CSSProperties = {
    ...placed(pageNumberZone(standard), standard),
    ...pageNumberStyle(standard),
    position: "fixed",
    fontFamily: family,
  };
  return createElement(
    "div",
    { style },
    ...pageNumberParts(format, word, <PageNumber />, <TotalPages />),
  );
}

// takumi breaks lines and pages itself here: there is no Editor to measure (docs/adr/0004).
function letterElement(
  letter: Letter,
  standard: LetterStandard,
  family: string,
  pageNumber: PageNumberFormat | undefined,
) {
  const { body } = standard.zones;
  const logo = typeof letter.logo === "string" ? letter.logo : letter.logo && LOGO_SRC;
  return (
    <div
      style={{
        position: "relative",
        paddingTop: mm(body.y - standard.margins.top),
        paddingLeft: mm(body.x),
      }}
    >
      {standard.marks.map((mark) => (
        <div
          key={mark.y}
          style={{
            ...placed({ ...mark, width: mark.length, height: 0.2 }, standard),
            backgroundColor: "#999",
          }}
        />
      ))}
      {logo ? (
        <img
          alt=""
          src={logo}
          style={{
            ...placed(standard.letterhead, standard),
            objectFit: "contain",
            objectPosition: "right top",
          }}
        />
      ) : null}
      {fixedZones(standard).map(([id, zone]) => (
        <div
          key={id}
          style={{ ...textStyle(standard, id, zone, family), ...placed(zone, standard) }}
        >
          {textOf(letter, standard, id)}
        </div>
      ))}
      <div style={textStyle(standard, "body", body, family)}>{letter.body}</div>
      {pageNumber
        ? pageNumberElement(pageNumber, letter.pageWord ?? "Page", standard, family)
        : null}
    </div>
  );
}

function checkTexts(letter: Letter) {
  // 0.1 printed it below the Info block; dropping it silently would cut it off without a word.
  if ("date" in letter) throw new TypeError("date is gone: put the date in infoBlock");
  for (const id of TEXT_FIELDS) {
    if (letter[id] !== undefined && typeof letter[id] !== "string") {
      throw new TypeError(`${id} must be a string`);
    }
  }
  if (letter.pageNumber !== undefined && !PAGE_NUMBER_FORMATS.includes(letter.pageNumber)) {
    throw new TypeError(`pageNumber must be one of ${PAGE_NUMBER_FORMATS.join(", ")}`);
  }
}

/** Renders a letter to PDF bytes, in Node and in the browser. */
export async function renderLetter(letter: Letter): Promise<Uint8Array> {
  checkTexts(letter);
  const standard =
    typeof letter.standard === "string" ? getStandard(letter.standard) : letter.standard;
  const { width, height } = pageDimensions(standard);
  const size = { width: width * PX_PER_MM, height: height * PX_PER_MM };
  const family = fontStack(letter.font !== undefined && letter.font !== "Inter");
  const fonts = await letterFonts(letter.font);

  const runsOver = async (id: TextZoneId, zone: TextZone) => {
    const node = (
      <div style={textStyle(standard, id, zone, family)}>{textOf(letter, standard, id)}</div>
    );
    // 0.5 px of slack absorbs rounding in the layout engine.
    return (await measure(node, { size, fonts })).height > zone.height * PX_PER_MM + 0.5;
  };

  const zones = fixedZones(standard);
  const over = await Promise.all(zones.map(([id, zone]) => runsOver(id, zone)));
  const overflows = zones.filter((_, i) => over[i]).map(([id]) => id);
  if (overflows.length) throw new OverflowError(overflows);
  // Only a Body taller than its room down to page 1's bottom margin gets a second page, and with it
  // a Page number. takumi pages by that room, not by the Body Zone's height.
  const { body } = standard.zones;
  const room = { ...body, height: height - standard.margins.bottom - body.y };
  const pageNumber =
    letter.pageNumber && (await runsOver("body", room)) ? letter.pageNumber : undefined;

  return render(letterElement(letter, standard, family, pageNumber), {
    size,
    margin: {
      top: standard.margins.top * PX_PER_MM,
      bottom: standard.margins.bottom * PX_PER_MM,
      left: 0,
      right: 0,
    },
    fonts,
    images: letter.logo instanceof Uint8Array ? [{ src: LOGO_SRC, data: letter.logo }] : [],
  });
}
