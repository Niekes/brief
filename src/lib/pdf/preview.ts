import * as pdfjsLib from "pdfjs-dist";

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url,
).toString();

/**
 * Draws every page of the pdf onto its own canvas, in page order, at `scale` canvas pixels per pt.
 * The default is sharp at the page's real size: a pt is 1/72 inch, a CSS pixel 1/96 inch. It is
 * capped at 2× so a long letter on a 3× phone does not hold hundreds of MB of pixels.
 */
export async function renderPdfPages(
  bytes: Uint8Array,
  scale = (96 / 72) * Math.min(devicePixelRatio, 2),
): Promise<HTMLCanvasElement[]> {
  // A copy: pdf.js moves the buffer to its worker, which would leave the caller's bytes empty.
  const loadingTask = pdfjsLib.getDocument({ data: bytes.slice() });
  try {
    const pdf = await loadingTask.promise;
    const canvases: HTMLCanvasElement[] = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement("canvas");
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      await page.render({ canvas, viewport }).promise;
      canvases.push(canvas);
    }
    return canvases;
  } finally {
    await loadingTask.destroy();
  }
}
