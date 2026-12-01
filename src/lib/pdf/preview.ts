import * as pdfjsLib from "pdfjs-dist";

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url,
).toString();

/** Draws every page of the pdf at 1:1 onto its own canvas, in page order. */
export async function renderPdfPages(bytes: Uint8Array): Promise<HTMLCanvasElement[]> {
  // A copy: pdf.js moves the buffer to its worker, which would leave the caller's bytes empty.
  const loadingTask = pdfjsLib.getDocument({ data: bytes.slice() });
  try {
    const pdf = await loadingTask.promise;
    const canvases: HTMLCanvasElement[] = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      const viewport = page.getViewport({ scale: 1 });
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
