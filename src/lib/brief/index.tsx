import type { CSSProperties, ReactNode } from "react";
import { measure, render } from "takumi-pdf";
import { fontStack, letterFonts, type BuiltInFont } from "../fonts";
import { getStandard, listStandards } from "../standards/registry";
import { FIXED_ZONES, type LetterStandard, type TextZoneId, type Zone } from "../standards/types";
import { pageDimensions } from "../standards/page";
import { PX_PER_MM } from "../standards/units";

export { listStandards };
export type { BuiltInFont, LetterStandard };

/** A letter to render. Every text is plain text; `\n` starts a new line. */
export interface Letter {
  /** A built-in Standard's id (see `listStandards()`) or your own Standard. */
  standard: string | LetterStandard;
  returnAddress?: string;
  address?: string;
  infoBlock?: string;
  subject?: string;
  body?: string;
  /** Printed as given, as the last line of the Info block. */
  date?: string;
  /** A data URL, or the bytes of a PNG or JPEG. */
  logo?: string | Uint8Array;
  /**
   * The font to set the whole letter in: a Built-in font's name, or the bytes of a TTF, OTF or WOFF2
   * file. Inter is the default and fills in characters the font lacks.
   */
  font?: BuiltInFont | Uint8Array | ArrayBuffer;
}

/** Thrown when text does not fit its fixed Zone; nothing is ever cut off silently. */
export class OverflowError extends Error {
  constructor(readonly fields: TextZoneId[]) {
    super(`Text does not fit its zone: ${fields.join(", ")}`);
    this.name = "OverflowError";
  }
}

const TEXT_FIELDS = [...FIXED_ZONES, "body", "date"] as const;
const LOGO_SRC = "brief:logo";
const mm = (value: number) => `${value}mm`;

function textOf(letter: Letter, standard: LetterStandard, id: TextZoneId): ReactNode {
  if (id !== "infoBlock") return letter[id] ?? "";
  const text = [letter.infoBlock, letter.date].filter(Boolean).join("\n");
  if (!letter.infoBlock) return text;
  // The Info block heading: its first line, at the Return address's size.
  const end = text.includes("\n") ? text.indexOf("\n") : text.length;
  return (
    <>
      <span style={{ fontSize: `${standard.zones.returnAddress.fontSize}pt` }}>
        {text.slice(0, end)}
      </span>
      {text.slice(end)}
    </>
  );
}

function textStyle(standard: LetterStandard, id: TextZoneId, family: string): CSSProperties {
  const zone = standard.zones[id];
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

// takumi breaks lines and pages itself here: there is no Editor to measure (docs/adr/0004).
function letterElement(letter: Letter, standard: LetterStandard, family: string) {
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
      {FIXED_ZONES.map((id) => (
        <div
          key={id}
          style={{ ...textStyle(standard, id, family), ...placed(standard.zones[id], standard) }}
        >
          {textOf(letter, standard, id)}
        </div>
      ))}
      <div style={textStyle(standard, "body", family)}>{letter.body}</div>
    </div>
  );
}

function checkTexts(letter: Letter) {
  for (const id of TEXT_FIELDS) {
    if (letter[id] !== undefined && typeof letter[id] !== "string") {
      throw new TypeError(`${id} must be a string`);
    }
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

  const heights = await Promise.all(
    FIXED_ZONES.map(async (id) => {
      const node = (
        <div style={textStyle(standard, id, family)}>{textOf(letter, standard, id)}</div>
      );
      return (await measure(node, { size, fonts })).height;
    }),
  );
  // 0.5 px of slack absorbs rounding in the layout engine.
  const overflows = FIXED_ZONES.filter(
    (id, i) => heights[i]! > standard.zones[id].height * PX_PER_MM + 0.5,
  );
  if (overflows.length) throw new OverflowError(overflows);

  return render(letterElement(letter, standard, family), {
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
