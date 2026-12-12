# brief

brief writes business letters as PDFs that follow a published letter standard, so every field lands where the standard says it belongs.

The app's labels come in several Interface languages, with English as the main one. In each language the labels translate the terms below (German: Norm, Briefkopf, Anschrift, Betreff, Text …). The _Avoid_ lists apply to code, docs and English writing, not to translated labels.

## Interface

**Interface language**:
The language of the app's own labels, chosen by the writer. It changes three things in the letter: the word of a Page number, such as "Seite" in "Seite 2", the language a Built-in Template's text is written in when the writer applies it, and the Standard a new Draft starts with, such as DIN 5008 Form B for German. Switching it later never rewrites what is already in the letter; only an empty Draft that still has the previous language's Standard moves to the new one.
_Avoid_: Locale, letter language, UI locale

**Wordmark**:
The app's name, "brief", drawn as a fixed shape in the app bar and the footer. It belongs to the app and never appears in a letter, unlike the sender's **Logo**.
_Avoid_: Logo, app logo, brand mark

**Update**:
A newer version of the app that is ready to take over from the one running. It replaces the running app without asking whenever that interrupts no one; only while the writer keeps working does the app offer it with a button instead.
_Avoid_: Refresh, upgrade, release, new version

**Editor bar**:
The bar over the paper, as wide as the page. It holds the menus that work on the letter and the tabs that switch between the Editor and the Preview.
_Avoid_: Toolbar, menubar, Menüleiste

## Standards and layout

**Standard**:
A rule set that fixes paper size and where each part of a letter sits on the page, such as DIN 5008 Form B. Most are published letter standards. US #10 Window, CTT DL Window and CTT 110×230 Two Windows are derived from window envelopes instead: the US publishes no letter standard, and Portugal's (NP 5) is no longer available.
_Avoid_: Norm, layout

**Page size**:
The paper format a Standard prescribes, such as A4 or US Letter. A Page size alone is not a Standard: it says nothing about where any part of the letter sits.
_Avoid_: Format, paper standard

**Form A / Form B**:
The two variants of DIN 5008. Form A has a shorter letterhead, so the address field sits higher. Form B has a taller letterhead, so the address field sits lower. Each one is its own Standard.
_Avoid_: Type A, short/long form

**Zone**:
A rectangle on the page, measured in millimetres, that a Standard reserves for one Field or mark.
_Avoid_: Box, area, Bereich, block, slot

**Guide**:
The outline of a Zone, in the theme's primary colour, drawn in the Editor to show where the Standard expects content. It never appears in the Preview or the exported letter.
_Avoid_: Guardrail, overlay, grid

**Overflow**:
The state of a fixed Zone whose Field content does not fit inside it.
_Avoid_: Overlap, clipping

**Editor**:
The page-true view of the letter where the writer types each Field directly into its Zone. Every line and page break shown in the Editor is exactly where it falls in the exported letter. Its colours follow the app's theme; only the layout is page-true.
_Avoid_: Form, input view, canvas

**Preview**:
The view that shows the exported letter itself, as the reader will receive it: always black on white, whatever the app's theme.
_Avoid_: Vorschau, render, print view

**Export**:
Saving the letter as a PDF file under a file name the writer chooses. The file holds exactly what the Preview shows.
_Avoid_: Download, save, print

**Page break**:
The point where the Body leaves one page and continues on the next. The Editor marks it with a dotted line across the page edge.
_Avoid_: Page boundary, separator

**Page number**:
The number printed on every page of a letter that runs to more than one page, page 1 included, in the format the writer picks: with the total (2/3), with a word (Page 2) or alone (2). The word is the Interface language's. A one-page letter has none, and the writer can turn it off.
_Avoid_: Pagination, page counter, footer, Seitenzahl

**Letter font**:
The single typeface the whole letter is set in: a Built-in font, Inter by default. Each letter has its own; a new letter starts in the one the writer was just using.
_Avoid_: Custom font, typeface setting

**Built-in font**:
A typeface brief ships for the writer to pick as the Letter font: Inter, Roboto, Arimo, Fraunces or Tinos. Arimo and Tinos set text as wide as Arial and Times New Roman. Inter is the default and also fills in characters any Letter font lacks.
_Avoid_: Bundled font, preset font, font library

## Letter fields

**Letterhead**:
The top strip of the first page, above the address field, that holds the sender's Logo. Its height depends on the Standard.
_Avoid_: Header, Briefkopf

**Logo**:
The sender's image printed in the Letterhead, on the first page only.
_Avoid_: Brand mark, header image

**Field**:
One piece of letter content the writer fills in, placed in exactly one Zone.
_Avoid_: Input, section

**Return address**:
The sender's address, visible through an envelope window, always at the same small size: in most Standards a single line above the Address, under CTT 110×230 Two Windows several lines in a window of its own. CTT DL Window has none, because CTT allows only the recipient's address in a window, and anything else visible at least 20 mm away from it.
_Avoid_: Sender line, Absenderzeile

**Address**:
The recipient's postal address, including any notes about how it was sent, inside the address field.
_Avoid_: Recipient, Anschrift

**Info block**:
The column beside the address, on the side the envelope window leaves free, that holds reference details, contact details and, if the writer types one, the date.
_Avoid_: Additional information, sidebar

**Info block heading**:
The first line of the Info block, printed as small as the Return address, also under a Standard that has none. Every line below it keeps the Info block's own size.
_Avoid_: Headline, head line, title

**Subject**:
The short statement of what the letter is about, set in bold above the body.
_Avoid_: Reference, Betreff, title

**Body**:
The letter's main text, from salutation to closing. It is the only Field allowed to continue onto later pages.
_Avoid_: Text, content

**Fold mark / Hole mark**:
Short lines in the page margin that show where to fold the page and where to punch it. They are part of the printed letter.
_Avoid_: Guide

## Templates

**Template**:
A letter kept to start new letters from, applied as a whole rather than Field by Field: a Built-in Template, or one the writer saves from their own letter. A saved Template holds the whole letter: every Field, empty ones too, the Logo, the Standard, the Page number and the Letter font. Applying a Template sets every part it holds and leaves the rest; from then on it is the writer's letter. A saved Template is known by its name, whatever its capitals: saving under a name that is already taken replaces that Template, and only after the writer says yes.
_Avoid_: Snippet, sample letter, model letter, preset, boilerplate

**Draft**:
A letter the writer is working on, kept without asking so it outlasts closing or reloading the app. The writer can keep several, each in its own Draft tab. Unlike a Template it has no name. It holds what a saved Template holds; the Export's file name belongs to the app, not to a Draft. Starting a new letter adds an empty Draft beside the others.
_Avoid_: Autosave, session, document, Entwurf

**Draft tab**:
The tab that stands for one Draft, named after its Subject, or "New letter" while it has none. Closing it deletes that Draft; there is always at least one. It is not one of the tabs that switch between the Editor and the Preview.
_Avoid_: Letter tab, document tab, file

**Built-in Template**:
A Template brief ships, such as the termination of a contract, with its Subject and Body written in every Interface language and blanks in brackets for the writer to fill in.
_Avoid_: Default template, example letter

## Dictation

**Dictation**:
Speaking text into the letter instead of typing it. The words land once, when the writer stops, at the cursor of the Field the writer was last in; with no such Field they go to the clipboard instead. The speech is recognised on the writer's device and never leaves it; where the device cannot recognise it, the browser's own recognition does, and sends it to the browser's maker, once the writer agreed.
_Avoid_: Speech input, voice input, transcription, Diktat

**Dictation button**:
The round microphone button floating at the bottom centre of the screen that starts a Dictation. While the writer speaks it becomes the Dictation pill. The writer can hide it, which ends a running Dictation and keeps its words. Over the Preview it shows only while a Dictation runs or waits.
_Avoid_: Mic, FAB, record button

**Dictation pill**:
The Dictation button widened while a Dictation runs: a pill with a wave that rises and falls with the writer's voice and lies flat in silence. Where the device is fast enough it also shows the words heard so far; they land in the letter only at the end. Clicking it ends the Dictation and keeps the words; Esc ends it and drops them. It also shows, and waits, while the speech model downloads or loads, while the browser asks for the microphone, and while the last words are written down.
_Avoid_: Recorder, waveform, overlay
