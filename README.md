<p align="center">
  <a href="https://github.com/sponsors/niekes"><img src="https://img.shields.io/badge/Sponsor_brief-EA4AAA?logo=githubsponsors&logoColor=white&style=for-the-badge" alt="Sponsor brief"></a>
</p>

<p align="center">
  <strong>A browser-based DIN 5008 letter writer: type straight onto the page, drop in a JPEG or PNG logo, and export a PDF that breaks every line where the editor did.</strong><br>
  No account, no upload. Free to use, and kept alive by one maintainer and the people who sponsor the work.
</p>

<p align="center">
  <a href="https://github.com/Niekes/brief/actions/workflows/main.yml"><img src="https://github.com/Niekes/brief/actions/workflows/main.yml/badge.svg" alt="Build"></a>
  <a href="https://github.com/Niekes/brief/actions/workflows/main.yml"><img src="https://img.shields.io/endpoint?url=https://raw.githubusercontent.com/Niekes/brief/main/.github/badges/coverage.json" alt="Coverage"></a>
  <a href="https://fallow.tools/docs/explanations/health/"><img src="https://raw.githubusercontent.com/Niekes/brief/main/.github/badges/health.svg" alt="fallow health"></a>
  <a href="https://www.npmjs.com/package/@niekes/brief"><img src="https://img.shields.io/npm/dt/@niekes/brief" alt="npm downloads"></a>
  <a href="https://www.npmjs.com/package/@niekes/brief"><img src="https://img.shields.io/npm/dw/@niekes/brief" alt="npm weekly downloads"></a>
  <a href="https://github.com/Niekes/brief/blob/main/LICENSE"><img src="https://img.shields.io/github/license/Niekes/brief" alt="License"></a>
  <a href="https://www.npmjs.com/package/@niekes/brief"><img src="https://img.shields.io/npm/v/@niekes/brief" alt="npm version"></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-Ready-blue" alt="TypeScript"></a>
  <a href="https://en.wikipedia.org/wiki/DIN_5008"><img src="https://img.shields.io/badge/DIN_5008-supported-blue" alt="DIN 5008"></a>
  <a href="https://github.com/Niekes/brief"><img src="https://img.shields.io/github/stars/Niekes/brief" alt="GitHub stars"></a>
  <a href="https://github.com/sponsors/niekes"><img src="https://img.shields.io/github/sponsors/niekes?logo=GitHub+Sponsors&logoColor=%23EA4AAA&style=flat" alt="GitHub Sponsors"></a>
</p>

<p align="center">
  <a href="https://react.dev/"><img src="https://img.shields.io/badge/React_19-20232A?logo=react&logoColor=61DAFB" alt="React 19"></a>
  <a href="https://vite.dev/"><img src="https://img.shields.io/badge/Vite_8-646CFF?logo=vite&logoColor=white" alt="Vite 8"></a>
  <a href="https://vitest.dev/"><img src="https://img.shields.io/badge/Vitest_4-6E9F18?logo=vitest&logoColor=white" alt="Vitest 4"></a>
  <a href="https://pnpm.io/"><img src="https://img.shields.io/badge/pnpm-12-F9AD00?logo=pnpm&logoColor=white" alt="pnpm"></a>
  <a href="https://pdfcn.dev/"><img src="https://img.shields.io/badge/Takumi-PDF-1F6FEB" alt="Takumi"></a>
  <a href="https://mozilla.github.io/pdf.js/"><img src="https://img.shields.io/badge/pdf.js-preview-1F6FEB" alt="pdf.js"></a>
  <a href="https://fallow.tools/"><img src="https://img.shields.io/badge/fallow-1F6FEB" alt="fallow"></a>
</p>

<p align="center">
  <a href="https://brief.niekes.com/">Live app</a> ·
  <a href="https://github.com/Niekes/brief">Source</a> ·
  <a href="https://github.com/Niekes/brief/issues">Issues</a>
</p>

---

## Sponsor brief

**brief** is free, and it always will be. There is no company behind it — just one maintainer working in spare time — so the cost of keeping it alive is paid for by the people who depend on it.

If brief saves you time, [become a sponsor](https://github.com/sponsors/niekes).

| Tier        | What you get                                                                                |
| ----------- | ------------------------------------------------------------------------------------------- |
| **$5/mo**   | Your name in the [sponsors list](#sponsors) and my sincere thanks                           |
| **$25/mo**  | The above, plus your logo in this README and priority issue triage                          |
| **$100/mo** | The above, plus direct email access for feature requests and a mention in the release notes |

Where the money goes:

- **Issue triage and bug fixes.** Sponsorship buys a reply within a couple of days instead of whenever I get to it.
- **A renderer that stays correct.** Keeping the DIN 5008 layout and the Takumi PDF output in shape as browser APIs and dependencies move on.
- **An editor that tells the truth.** Keeping every line and page break in the editor exactly where the exported PDF puts it.
- **Templates.** Keeping the saved Templates in IndexedDB reliable, and the Built-in ones well written in every language.
- **Time for new work.** Whatever the community dreams up, when there's room for it.

Prefer a one-off? The [sponsor page](https://github.com/sponsors/niekes) also takes one-time contributions.

**Need a company sponsorship or an invoice?** [Get in touch](mailto:s@niekes.com).

## Sponsors

Thank you to the people who make this possible. Sponsors at $25/mo and above get their logo in this README; everyone gets their name below.

<!-- New sponsors go below this line, one per line. -->

## Using brief

No install — it runs in the browser at [brief.niekes.com](https://brief.niekes.com/).

Everything is client-side: letters and Templates never leave the browser.

To work on it locally:

```bash
pnpm install
pnpm dev
```

`pnpm dev` serves the app at `http://localhost:3000`. Build with `pnpm build` and run the local checks with `pnpm verify`.

## Use it as a library

`@niekes/brief` turns a plain object into PDF bytes, in Node 22+ and in the browser:

```bash
npm install @niekes/brief
```

```js
import { renderLetter, listStandards, OverflowError } from "@niekes/brief";

const pdf = await renderLetter({
  standard: "din-5008-b", // or any id from listStandards(), or your own Standard object
  returnAddress: "Muster GmbH · Hauptstr. 1 · 12345 Berlin",
  address: "Herr Max Muster\nBeispielweg 2\n54321 Köln",
  infoBlock: "Ihr Zeichen: ab\n30.11.2026",
  subject: "Angebot",
  body: "Sehr geehrter Herr Muster,\n\n…",
  logo: pngBytes, // optional: bytes or a data URL
  font: "Roboto", // optional: "Inter" (default), "Roboto", "Fraunces", or TTF, OTF or WOFF2 bytes
  pageNumber: "word", // optional: "total" (2/3), "word" (Seite 2) or "number" (2)
  pageWord: "Seite", // optional: the word "word" prints; "Page" when left out
}); // Uint8Array
```

- Every field is optional plain text; `\n` starts a new line. The body flows onto later pages.
- `pageNumber` prints a Page number in the bottom margin of every page, right-aligned with the body, once the letter runs to more than one page. `pageWord` is the word the `"word"` format prints; left out, it is "Page".
- Text that does not fit a fixed zone throws an `OverflowError` whose `fields` name the fields that do not fit. Nothing is cut off silently.
- `listStandards()` returns the built-in Standards: `din-5008-a`, `din-5008-b`, `us-10-window`, `ctt-dl-window`, `ctt-110x230-two-windows`, `sn-010130-left`, `sn-010130-right`, `nen-1026-left` and `nen-1026-right`. Pass your own `LetterStandard` (page size, margins and zones in millimetres) for any other one.
- `us-10-window` is derived from the USPS #10 window envelope, not from a published letter standard. Test-print it into a real envelope before relying on it.
- `ctt-dl-window` is derived the same way from CTT's addressing rules and a common Portuguese DL window envelope, because Portugal's letter standard (NP 5) is no longer available. CTT allows only the recipient's address in the window, so this Standard has no Return address zone and leaves `returnAddress` out.
- `ctt-110x230-two-windows` is for Portugal's 110 × 230 mm envelope with two windows, measured on a real one, since no public source gives where its windows sit. The Return address gets the sender window to itself, top left, at least 20 mm from the recipient's Address, as CTT asks.
- `sn-010130-*` and `nen-1026-*` place the Address in a Swiss or Dutch window envelope. Both standards are paywalled, so their windows come from secondary sources (Swiss Post's ePost format spec, the `brief` LaTeX class). Test-print them too.
- `font` takes a Built-in font's name, loaded from the package when first used, or a font file's bytes. Inter fills in characters the font lacks.
- The library breaks lines itself, so its line breaks can differ from the app's Editor ([ADR 0004](docs/adr/0004-library-lays-out-without-a-browser.md)).

## How it works

- The Editor is the page itself: each field is typed into its zone, the body flows over dotted page breaks, Guides outline every zone, and a red fill flags a zone whose text does not fit. Each `LetterStandard` is zone data in millimetres (DIN 5008, US #10 Window, CTT, SN 010130 and NEN 1026, [ADR 0002](docs/adr/0002-standards-are-zone-data.md)). Terms are defined in [GLOSSARY.md](GLOSSARY.md).
- **The browser decides where lines and pages break.** On export, the Editor measures every line it laid out and Takumi draws exactly those lines into the PDF, without wrapping anything itself ([ADR 0003](docs/adr/0003-browser-decides-the-layout.md)).
- The letter is set in a Built-in font (Inter, Roboto or Fraunces), bundled with the app and the library; the library also takes a font file's bytes. Both the Editor and the PDF fall back to Inter.
- The Preview tab paints the real PDF with pdf.js, page by page.
- A saved Template is the whole letter (Fields, Logo, Standard, Page number) in IndexedDB via `idb-keyval`. A Built-in Template's Subject and Body are i18n strings, so each Interface language has its own.
- The UI uses untouched [shadcn](https://ui.shadcn.com/) primitives in `src/components/ui/`, and they are only reachable through the `App*` components in `src/components/app-*.tsx` ([ADR 0001](docs/adr/0001-shadcn-primitives-behind-app-components.md)). The UI font, Outfit, is bundled with the app instead of loaded from a font CDN.

## Quality gates

| Gate             | Command                                                                 | Result                                                                |
| ---------------- | ----------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Typecheck        | `pnpm typecheck`                                                        | ✓                                                                     |
| Format + lint    | `vp check`                                                              | ✓                                                                     |
| Tests + coverage | `pnpm exec vitest run --coverage`                                       | unit in Node, Editor/App in headless Chromium; see the coverage badge |
| Dead code        | `fallow dead-code`                                                      | no findings                                                           |
| Architecture     | `fallow architecture`                                                   | no findings                                                           |
| Health           | `fallow health --coverage coverage/coverage-final.json --min-score 100` | see the fallow health badge                                           |
| Production build | `pnpm build`                                                            | ✓                                                                     |

`pnpm verify` runs the typecheck, lint, tests with coverage, `fallow dead-code`, `fallow dupes` and `fallow architecture`. `pnpm fallow` adds the audit and health passes; `vp check` is vite-plus' format + lint command.

## Star History

[![Star History Chart](https://api.star-history.com/svg?repos=niekes/brief&type=date&legend=bottom-right)](https://www.star-history.com/#niekes/brief&type=date&legend=bottom-right)
