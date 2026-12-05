# The Letter font belongs to the letter

Templates first left the Letter font out: it was one setting for the whole app, kept under `letter-font`, so a writer who picked a font once had it on every letter. That made a saved Template come back in whatever font the app had at the time, not the one it was designed in. Now the Letter font is part of the letter, like the Logo and the Standard: a saved Template and each Draft hold it by its Built-in font's name, Inter included.

## Considered options

- **Keep one font for the app**: rejected. A Template, the way to start a letter as it was, would not look as it was saved.
- **Templates set the app's font when applied, Drafts hold none**: rejected. Applying a Template in one Draft tab would change the font of every other tab.

## Consequences

- A new letter starts in the Letter font of the Draft that showed, so the writer keeps their font without picking it again.
- A missing font means "leave the current one": Templates saved before this, and the Built-in Template, which holds no font, keep the writer's. So a Template saved in Inter stores Inter.
- Drafts saved before this open in the font kept under `letter-font`, which they were shown in, and are saved with it at once. That key is no longer written and goes in a later release.
- Picking a font is an edit to the Draft that shows: it saves it, and leaves the other tabs alone.
- A Draft's font that fails to load is set in Inter for now; the Draft keeps its choice. The Font menu ticks the font the Editor is set in.
