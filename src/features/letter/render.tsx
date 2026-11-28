import type { CSSProperties } from "react";
import { measure, render } from "takumi-pdf";
import { googleFonts } from "@takumi-rs/helpers";
import {
  FIXED_ZONES,
  pageDimensions,
  type LetterStandard,
  type TextZoneId,
  type Zone,
} from "@/lib/standards/types";
import type { LetterContent, LetterDocument } from "./types";

const PX_PER_MM = 96 / 25.4;
const mm = (value: number) => `${value}mm`;

let fonts: ReturnType<typeof googleFonts> | undefined;

// Fetched once per session; a failed fetch is retried on the next render.
function loadFonts(): ReturnType<typeof googleFonts> {
  fonts ??= googleFonts(["Inter"]).catch((error: unknown) => {
    fonts = undefined;
    throw error;
  });
  return fonts;
}

function zoneText(content: LetterContent, id: TextZoneId): string {
  if (id !== "infoBlock") return content[id];
  return [content.infoBlock, content.date].filter(Boolean).join("\n");
}

function textStyle(standard: LetterStandard, id: TextZoneId): CSSProperties {
  const zone = standard.zones[id];
  return {
    width: mm(zone.width),
    fontFamily: "Inter",
    fontSize: `${zone.fontSize}pt`,
    fontWeight: id === "subject" ? 700 : 400,
    lineHeight: `${standard.lineHeight}pt`,
    whiteSpace: "pre-wrap",
    // Break long e-mail addresses or URLs instead of running past the zone edge.
    overflowWrap: "anywhere",
  };
}

/** Places a page-1 zone; the page content box starts at the top margin. */
function placed(zone: Zone, standard: LetterStandard): CSSProperties {
  return {
    position: "absolute",
    left: mm(zone.x),
    top: mm(zone.y - standard.margins.top),
    height: mm(zone.height),
    overflow: "hidden",
  };
}

function letterElement({ standard, content }: LetterDocument) {
  const { body } = standard.zones;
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
            width: mm(mark.length),
            backgroundColor: "#999",
          }}
        />
      ))}
      {content.logo ? (
        <img
          alt=""
          src={content.logo}
          style={{
            ...placed(standard.letterhead, standard),
            width: mm(standard.letterhead.width),
            objectFit: "contain",
            objectPosition: "right top",
          }}
        />
      ) : null}
      {FIXED_ZONES.map((id) => (
        <div
          key={id}
          style={{
            ...textStyle(standard, id),
            ...placed(standard.zones[id], standard),
          }}
        >
          {zoneText(content, id)}
        </div>
      ))}
      <div style={textStyle(standard, "body")}>{content.body}</div>
    </div>
  );
}

function pageSize(standard: LetterStandard) {
  const { width, height } = pageDimensions(standard);
  return { width: width * PX_PER_MM, height: height * PX_PER_MM };
}

export async function renderLetterToBytes(doc: LetterDocument): Promise<Uint8Array> {
  const { margins } = doc.standard;
  return render(letterElement(doc), {
    size: pageSize(doc.standard),
    margin: {
      top: margins.top * PX_PER_MM,
      bottom: margins.bottom * PX_PER_MM,
      left: 0,
      right: 0,
    },
    fonts: await loadFonts(),
    lang: "de",
  });
}

/**
 * The fixed zones whose text is taller than the zone.
 * shortcut: measures with the fonts the last render registered, so the very first
 * check may wrap with the fallback font; call it after renderLetterToBytes.
 */
export async function findOverflows({ standard, content }: LetterDocument): Promise<TextZoneId[]> {
  const heights = await Promise.all(
    FIXED_ZONES.map(async (id) => {
      const node = <div style={textStyle(standard, id)}>{zoneText(content, id)}</div>;
      return (await measure(node, { size: pageSize(standard) })).height;
    }),
  );
  // 0.5 px of slack absorbs rounding in the layout engine.
  return FIXED_ZONES.filter((id, i) => heights[i]! > standard.zones[id].height * PX_PER_MM + 0.5);
}
