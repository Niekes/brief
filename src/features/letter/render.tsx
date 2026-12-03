import type { CSSProperties } from "react";
import { render } from "takumi-pdf";
import { type LetterStandard, type Zone } from "@/lib/standards/types";
import { pageDimensions } from "@/lib/standards/page";
import { pageNumberParts, pageNumberStyle, pageNumberZone } from "@/lib/standards/page-number";
import { PX_PER_MM } from "@/lib/standards/units";
import { fontStack, letterFonts } from "@/lib/fonts";
import type { LetterDocument, Line } from "./types";

const mm = (value: number) => `${value}mm`;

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

function letterElement({ standard, layout, logo, font, pageNumber }: LetterDocument) {
  const { width, height } = pageDimensions(standard);
  const pages = layout.length ? layout : [[]];
  const numbered = pageNumber && pages.length > 1;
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
          {numbered && (
            <div style={{ ...placed(pageNumberZone(standard)), ...pageNumberStyle(standard) }}>
              {pageNumberParts(pageNumber.format, pageNumber.word, page + 1, pages.length).join("")}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

export async function renderLetterToBytes(doc: LetterDocument): Promise<Uint8Array> {
  const { width, height } = pageDimensions(doc.standard);
  return render(letterElement(doc), {
    size: { width: width * PX_PER_MM, height: height * PX_PER_MM },
    margin: 0,
    fonts: await letterFonts(doc.font ? (doc.font.data ?? doc.font.name) : undefined),
    lang: "de",
  });
}
