# Every letter standard is plain zone data that one renderer reads

> Partly superseded by [ADR 0003](0003-browser-decides-the-layout.md): the renderer no longer flows the body or checks overflow; the Editor does both and hands the renderer finished lines.

A `LetterStandard` (`src/lib/standards/`) is only data: page size, top and bottom margins, the letterhead, one zone in millimetres per field, and the fold and hole marks. One renderer (`src/features/letter/render.tsx`) places every fixed field absolutely inside its zone, lets the body flow from its page-1 zone onto later pages, and checks every fixed zone for overflow. The preview guides read the same zones. Adding a standard means adding a data file and registering it, with no renderer change.

## Considered options

- **A hand-written layout per standard**: rejected. Every standard would need its own placement code, its own overflow check and its own guides, and they would drift apart.
- **Flow layout with margins and spacing** (the first version): rejected. Fields pushed each other around and overlapped, and nothing tied a field to the position the standard prescribes.

## Consequences

- A new standard is covered by the placement test (`placement.test.tsx`) automatically: it renders a real PDF for every registered standard and checks with pdf.js that each field's text lies inside its zone (±0.5 mm).
- Page-1 zones must start at or below the top margin, because the PDF engine clips content placed above the page's content box. `din5008.test.ts` checks this for DIN 5008.
- A standard that needs a layout feature zones can't express needs a renderer change, and probably a new ADR. A second window is not one: CTT 110×230 Two Windows puts its Return address zone in the sender window, and the renderer places it like any other zone.
