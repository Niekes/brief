# The library lays out the letter itself; the browser decides only in the Editor

> Narrows [ADR 0003](0003-browser-decides-the-layout.md): the browser deciding line and page breaks applies to the Editor only.

brief is also published as an npm library (`@niekes/brief`): a caller passes the letter's content and a Standard and gets PDF bytes back, in Node and in the browser. There is no Editor there, and in Node no DOM, so nothing can measure where the browser would break lines. The library lets takumi break the Body into lines and pages itself. The app keeps the browser-measured path, so the Editor stays page-true.

## Considered options

- **The library takes pre-measured lines**: rejected. It only works next to a live DOM, so it is useless in Node and pointless for callers without an Editor.
- **takumi breaks lines everywhere and the Editor copies it**: rejected for the same reason as in ADR 0003: we would have to write our own editor.

## Consequences

- The same text can break at different words in the app's PDF and the library's PDF. Each is consistent with itself; they are not promised to match each other.
- The library needs its own checks for page flow and Overflow, which the Editor does in the app.
