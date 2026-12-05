# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Built-in fonts Arimo and Tinos, as wide as Arial and Times New Roman, so a letter keeps the line breaks it had in those fonts. The Font menu lists the sans-serifs first, then the serifs. The library takes them as `font: "Arimo"` or `font: "Tinos"`.

### Changed

- The Letter font belongs to the letter, not to the app. A saved Template brings back the font it was saved in, Inter too, and each Draft keeps its own. A new letter starts in the font that showed. Templates saved before keep the current font when applied, and Drafts saved before open in the font the app had.

## [0.2.0] - 2026-12-05

### Upgrading from 0.1

The library has two breaking changes:

- `renderLetter` throws a `TypeError` when the letter still passes `date`. Put the date in `infoBlock` instead, for example as its last line.
- `LetterStandard.zones.returnAddress` is optional, because CTT DL Window has none. Check it before you read it.

### Added

- Letter standards SN 010130 Window Left and Right (`sn-010130-left`, `sn-010130-right`) and NEN 1026 Window Left and Right (`nen-1026-left`, `nen-1026-right`), for Swiss and Dutch window envelopes.
- Letter standard CTT DL Window, for Portugal's DL window envelopes. It has no Return address, since CTT allows only the recipient's address in the window.
- Letter standard CTT 110×230 Two Windows, for Portugal's envelopes with a sender window top left and a recipient window below it on the right. The Return address fills the sender window, on up to five lines. Both CTT Standards keep text 0.5 mm inside every window edge, so the CTT DL Window Address holds 7 lines.
- Dutch as an Interface language.
- Built-in fonts Roboto and Fraunces next to Inter, each loaded only when it is first used. The library takes one by name, as `font: "Roboto"` or `font: "Fraunces"`, and still takes a font file's bytes.
- The app works offline and installs as an app. The letter is kept as a Draft in the browser, so closing or reloading loses nothing, and File → New letter starts over. An Update applies itself when that interrupts no one, and otherwise waits behind a button.
- Templates: start a letter from a Template under the Templates menu. The Built-in Template, the termination of a contract, fills the Subject and Body in the Interface language, with blanks in brackets, and keeps your addresses. Save as Template… keeps the whole letter (Fields, Logo, Standard and Page number) in the browser, to start new letters from; Delete removes one. Applying a Template asks first when it would replace text you typed.
- Page numbers: under Letter → Page number, a letter that runs to more than one page is numbered on every page as 2/3, Seite 2 or 2, in the bottom margin, right-aligned with the Body. The word follows the Interface language (Page, Seite, Pagina, Página), the one thing in the letter that does. The library takes the same choice as `pageNumber: "total" | "word" | "number"`, with the word as `pageWord` ("Page" when left out).

### Changed

- The app starts sooner: the PDF engine loads only when the Preview or the Export dialog first needs it, which halves the code the app downloads before it shows the Editor.
- The Preview shows its pages at their real size, as large as the Editor's, and sharp on high-density screens. While they are drawn, white pages of that size hold their place under a soft, slow sheen, and the drawn pages decode into them through a character grid instead of popping in. The Export dialog's first page comes in the same way. With reduced motion, the pages simply appear and "Generating preview…" shows while they are drawn.
- The Letter font has a menu of its own, Font, next to Letter. Each font is named in its own face.
- The Editor's paper follows the app's theme and goes dark in dark mode. The Preview and the exported PDF stay black on white.
- Every control takes the same hover tone, a touch lighter than itself in dark mode and a touch darker in light mode, and keeps its text colour: menus no longer turn gold, and Cancel stays readable in dark mode. Whatever cannot be used now is greyed out, with a not-allowed pointer, such as Delete under Templates while there are none.

### Removed

- Snippets, replaced by Templates: a Template holds the whole letter instead of one Field.
- Uploading a Letter font in the app: pick a Built-in font instead. The library still takes a font file's bytes.
- The Letter date: the Info block no longer gets a line of its own prefilled with today's date. Type the date where your convention puts it, in the Info block or the Body. The library drops its `date` option the same way, and refuses a letter that still passes one.

### Fixed

- A page that holds only blank lines at the end of the Body is now in the exported PDF too, as the Editor shows it.

## [0.1.0] - 2026-12-01

### Added

- The app: a browser-based letter writer at [brief.niekes.com](https://brief.niekes.com/), rewritten in React. Type straight onto the page, drop in a logo, see the real PDF in the Preview tab and export it with every line and page break where the Editor put them.
- Letter standards DIN 5008 Form A, DIN 5008 Form B and US #10 Window.
- Saved snippets and an uploaded letter font, kept in the browser.
- The app name drawn as a Gloock wordmark in the header.
- `@niekes/brief`, the library: `renderLetter()` turns a plain object into PDF bytes in Node 22+ and the browser, `listStandards()` lists the built-in standards, and `OverflowError` names the fields that do not fit their zone.
