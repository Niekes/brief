// Renders public/og.png: screenshots the Editor, then the og.html card with that shot in it.
import { writeFile } from "node:fs/promises";
import { chromium } from "playwright";
import { createServer } from "vite";

const server = await createServer({ server: { port: 0 }, logLevel: "error" });
await server.listen();
const url = server.resolvedUrls?.local[0];
if (!url) throw new Error("Vite dev server has no local URL");

const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    // Tall enough that the paper needs no scrolling under the sticky header.
    viewport: { width: 1200, height: 1600 },
    deviceScaleFactor: 2,
    colorScheme: "light",
  });
  await page.goto(`${url}?lang=en`);
  await page.getByRole("menuitem", { name: "Templates" }).click();
  await page.getByRole("menuitem", { name: "Termination of contract" }).click();
  const shot = await page.getByTestId("paper").screenshot();

  await page.setViewportSize({ width: 1200, height: 630 });
  await page.addInitScript(
    (data) => {
      (window as unknown as { editorShot: string }).editorShot = data;
    },
    `data:image/png;base64,${shot.toString("base64")}`,
  );
  await page.goto(`${url}og.html`);
  await page.evaluate(() => document.fonts.ready);
  const card = await page.locator("#root").screenshot({ scale: "css" });
  await writeFile(new URL("../public/og.png", import.meta.url), card);
} finally {
  await browser.close();
  await server.close();
}
