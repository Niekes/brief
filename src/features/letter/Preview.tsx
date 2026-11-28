import { useEffect, useRef, useState } from "react";
import { AppButton } from "@/components/app-button";
import { renderPdfToCanvas } from "@/lib/pdf/preview";
import {
  pageDimensions,
  type LetterStandard,
  type TextZoneId,
  type Zone,
} from "@/lib/standards/types";
import { FIELD_LABELS, FIELDS } from "./fields";

export interface PreviewProps {
  bytes: Uint8Array | null;
  standard: LetterStandard;
  overflow: TextZoneId[];
}

export function Preview({ bytes, standard, overflow }: PreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  // pdf.js refuses two renders on one canvas at once, so renders run one after another.
  const queue = useRef(Promise.resolve());
  const [showGuides, setShowGuides] = useState(true);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const clear = () => canvas.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
    queue.current = queue.current.then(() =>
      bytes ? renderPdfToCanvas(bytes, canvas).catch(clear) : clear(),
    );
  }, [bytes]);

  return (
    <>
      <div className="mb-2">
        <AppButton variant="secondary" onClick={() => setShowGuides((on) => !on)}>
          {showGuides ? "Hilfslinien ausblenden" : "Hilfslinien einblenden"}
        </AppButton>
      </div>
      {overflow.length ? (
        <p role="alert" className="mb-2 text-sm text-destructive">
          Zu viel Text für: {overflow.map((id) => FIELD_LABELS[id]).join(", ")}
        </p>
      ) : null}
      <div className="relative inline-block">
        <canvas ref={canvasRef} className="block max-w-full border" />
        {showGuides && bytes ? <Guides standard={standard} overflow={overflow} /> : null}
      </div>
    </>
  );
}

/** Red outlines of the standard's zones, placed in % of the page so they follow canvas scaling. */
function Guides({ standard, overflow }: Omit<PreviewProps, "bytes">) {
  const page = pageDimensions(standard);
  const guides: Array<[keyof typeof FIELD_LABELS, Zone]> = [
    ["letterhead", standard.letterhead],
    ...FIELDS.map((id): [TextZoneId, Zone] => [id, standard.zones[id]]),
  ];
  return guides.map(([id, zone]) => (
    <div
      key={id}
      data-testid={`guide-${id}`}
      className={`absolute border border-red-600 text-[8px] leading-none text-red-600 ${
        overflow.includes(id as TextZoneId) ? "bg-red-600/30" : ""
      }`}
      style={{
        left: `${(zone.x / page.width) * 100}%`,
        top: `${(zone.y / page.height) * 100}%`,
        width: `${(zone.width / page.width) * 100}%`,
        height: `${(zone.height / page.height) * 100}%`,
      }}
    >
      {/* Top-right, where left-aligned field text rarely reaches. */}
      <span className="absolute top-0 right-0 bg-white/70 px-0.5">{FIELD_LABELS[id]}</span>
    </div>
  ));
}
