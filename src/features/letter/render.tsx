import type { CSSProperties } from "react";
import { render } from "takumi-pdf";
import { googleFonts } from "@takumi-rs/helpers";
import { pageDimensions, type LetterStandard, type Zone } from "@/lib/standards/types";
import { fontStack, LETTER_FONT_FAMILY } from "./font";
import { PX_PER_MM } from "./measure";
import type { LetterDocument, Line } from "./types";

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

const placed = ({ x, y, width, height }: Zone): CSSProperties => ({
  position: "absolute",
  left: mm(x),
  top: mm(y),
  width: mm(width),
  height: mm(height),
});

/** Draws a line exactly as the Editor measured it: no wrapping, no page flow (docs/adr/0003). */
function lineElement({ x, y, runs }: Line, standard: LetterStandard, key: number) {
  return (
    <div
      key={key}
      style={{
        position: "absolute",
        left: mm(x),
        top: mm(y),
        fontSize: `${runs[0]!.fontSize}pt`,
        lineHeight: `${standard.lineHeight}pt`,
        whiteSpace: "pre",
      }}
    >
      {runs.map((run, i) => (
        <span key={i} style={{ fontSize: `${run.fontSize}pt`, fontWeight: run.bold ? 700 : 400 }}>
          {run.text}
        </span>
      ))}
    </div>
  );
}

function letterElement({ standard, layout, logo, font }: LetterDocument) {
  const { width, height } = pageDimensions(standard);
  const pages = layout.length ? layout : [[]];
  return (
    <div style={{ fontFamily: fontStack(font !== null) }}>
      {pages.map((lines, page) => (
        <div
          key={page}
          style={{
            position: "relative",
            width: width * PX_PER_MM,
            height: height * PX_PER_MM,
            overflow: "hidden",
          }}
        >
          {page === 0 &&
            standard.marks.map((mark) => (
              <div
                key={mark.y}
                style={{
                  ...placed({ ...mark, width: mark.length, height: 0.2 }),
                  backgroundColor: "#999",
                }}
              />
            ))}
          {page === 0 && logo ? (
            <img
              alt=""
              src={logo}
              style={{
                ...placed(standard.letterhead),
                objectFit: "contain",
                objectPosition: "right top",
              }}
            />
          ) : null}
          {lines.map((line, i) => lineElement(line, standard, i))}
        </div>
      ))}
    </div>
  );
}

export async function renderLetterToBytes(doc: LetterDocument): Promise<Uint8Array> {
  const { width, height } = pageDimensions(doc.standard);
  const inter = await loadFonts();
  return render(letterElement(doc), {
    size: { width: width * PX_PER_MM, height: height * PX_PER_MM },
    margin: 0,
    fonts: doc.font ? [...inter, { name: LETTER_FONT_FAMILY, data: doc.font.data }] : inter,
    lang: "de",
  });
}
