# Built-in fonts load on demand, one chunk per font

brief ships several Built-in fonts (Inter, Roboto, Arimo, Fraunces, Tinos). If they were inlined up front the way Inter used to be, every font would sit in the app's first download and in every library caller's bundle. So each Built-in font is its own WOFF2 chunk, regular and bold only, loaded by dynamic import the first time it is needed. Inter loads the same way: it is the default and the fallback, so it is always needed, but no longer before the first paint.

The library takes `font: "<name>" | bytes`. A name loads that chunk inside `renderLetter`, which is already async. The chunks are local files in the package, so a PDF still never needs the network.

## Considered options

- **Inline every font eagerly**: rejected. Download and parse cost grows with every font added, for every user, whether they pick it or not.
- **One npm package per font**: rejected for now. It keeps the core tarball small but adds a release per font; revisit if the tarball becomes a problem.
- **Callers bring their own bytes only**: rejected. The app needs the same Built-in fonts, and the library would lose a one-line way to use them.

## Consequences

- The npm tarball still grows with each font (WOFF2 keeps it to roughly 100–150 KB per weight); only what a caller uses is loaded.
- The Editor stays blank until Inter and the Letter font are loaded, so it never measures lines in a fallback font (ADR 0003 needs the same bytes on both sides). A new choice swaps in only once its files are loaded.
- The app keeps a Built-in font by its name. Only the library still takes a font file's bytes; the app dropped font uploads.
- Fraunces is cut from its variable font as static instances at text optical size (opsz 9), not soft, not wonky.
- Arimo and Tinos have the same character widths as Arial and Times New Roman, so a letter keeps the line breaks it had in those fonts. Arimo is cut from its variable font at 400 and 700; both drop TrueType hinting, which keeps each weight near 110–120 KB and leaves every width unchanged.
- Weights other than 400 and 700 are not available until formatting needs them.
- The Font menu names each Built-in font in its own regular face. Those come from plain `@font-face` rules the browser fetches the first time the menu shows them, so a font's regular face can be downloaded twice: once for the menu, once inlined for the letter.
