# The browser decides where lines and pages break; the PDF copies it

> Narrowed by [ADR 0004](0004-library-lays-out-without-a-browser.md): this applies to the Editor only; the npm library lets takumi break lines itself.

The Editor shows the letter page-true: each Field is typed straight into its Zone, and a dotted line marks every Page break. Two layout engines are involved: the browser lays out the Editor and takumi-pdf lays out the PDF. Left alone, they can soft-wrap the same paragraph at different words. So the browser is the only one that decides. The Editor measures where every line and page actually breaks and hands the renderer **pages → lines → styled runs** (one run per line for now, styled like its whole Field). The renderer places each line exactly where it is told and never wraps or breaks a page itself.

This replaces the part of ADR 0002 where the renderer lets the Body flow across pages. Zones stay plain data, and Guides and Overflow still read them.

## Considered options

- **Both engines wrap on their own, with the same font**: rejected. Different line-breaking rules and rounding still give the occasional mismatch, which breaks the 1:1 promise in exactly the cases a writer notices.
- **takumi decides and the Editor copies it**: rejected. That means writing our own editor that draws takumi's layout output, instead of using the browser's own text editing.

## Consequences

- Both sides must use the same Letter font file and the same fallback, with hyphenation off, so that a measured line is drawn with the same width.
- jsdom can't measure layout. A unit test checks that the renderer draws the lines it is given at the given positions, and one real-browser test (Vitest browser mode) checks that the Editor's lines match the PDF's lines.
- Formatting adds run styles to the handoff format. The renderer needs no change in how it places lines.
- The Preview renders the real PDF when its tab is opened. It is a check, not the editing surface.
