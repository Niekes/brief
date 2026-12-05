import SiriWave from "siriwave";

// From aicn's Speech Wave Input (v0.4.0), which itself is a textarea and does not fit a Field.

// siriwave takes "r,g,b": a pixel painted in any CSS color gives it, oklch tokens included.
function rgb(color: string) {
  const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  return Array.from(context.getImageData(0, 0, 1, 1).data.subarray(0, 3));
}

// The curves in --wave-1 to --wave-3 of the strip, read as the Dictation starts.
function curves(strip: HTMLElement) {
  const style = getComputedStyle(strip);
  const token = (name: string) => style.getPropertyValue(name).trim();
  const dark = rgb(token("--popover")).reduce((sum, channel) => sum + channel) < 3 * 128;
  const colors = [1, 2, 3].map((n) => ({ color: rgb(token(`--wave-${n}`)).join(",") }));
  return {
    // "lighter" glows on a dark pill and washes out on a light one.
    globalCompositeOperation: dark ? ("lighter" as const) : ("source-over" as const),
    // siriwave paints its base line white, which a light pill cannot show.
    curveDefinition: dark ? [{ color: "255,255,255", supportLine: true }, ...colors] : colors,
  };
}

// siriwave's ios9 curves fill about a third of their height at amplitude 1: speech fills it.
const GAIN = 3;

/** Draws the wave into the strip and follows the level on every frame, until the cleanup. */
export function follow(strip: HTMLElement, level: () => number) {
  const wave = new SiriWave({
    container: strip,
    style: "ios9",
    amplitude: 0,
    // With reduced motion the curves grow and shrink, but do not travel.
    speed: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 0.2,
    ...curves(strip),
  });
  let frame = requestAnimationFrame(function step() {
    wave.setAmplitude(level() * GAIN);
    frame = requestAnimationFrame(step);
  });
  return () => {
    cancelAnimationFrame(frame);
    wave.dispose();
  };
}
