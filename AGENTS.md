# brief

## Agent skills

### Issue tracker

Issues live in GitHub Issues for Niekes/brief, via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default triage labels, unchanged (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Theme

The colours, radius, shadows and tracking in `src/index.css` come from a tweakcn theme. To pull it in again, run:

```sh
pnpm dlx shadcn@latest add https://tweakcn.com/r/themes/cmkqudn9u000904l4h6ii267o
```

After it rewrites `src/index.css`, put these overrides back:

- **Font:** set every `--font-sans` back to Outfit. Inter is the letter's font (`src/lib/fonts/`), so the app's UI must not use it. The one exception is the Font menu, which names each Letter font in its own face.
- **Paper:** the Editor page uses the theme's `--card` and `--card-foreground`, so it goes dark with the app. The Preview, the Export dialog's thumbnail and the PDF itself are always white with black text. The Editor page also sets `letterSpacing: 0` (`src/features/letter/Editor.tsx`), because the PDF uses no tracking (docs/adr/0003).
- **Pointer cursor, hover tone and disabled look:** the unlayered rules that give every clickable element `cursor: pointer`, give every control the same `--hover` tone (the gold button and the round Dictation button a bigger step of it, the Dictation pill the same step over its own surface, its stop square a gold circle) without changing its text, only ring menu entries on keyboard focus, and grey out whatever is disabled with `cursor: not-allowed` (all must stay outside `@layer`, or the primitives' utilities win).
- **Toasts:** the unlayered `.tst-viewport` rules that give Ding's toasts the theme's colours and font, and make them follow the `.dark` class instead of the system.
- **Preview faces, paper sheen and scroll fades:** the `@font-face` rules for the Font menu's Roboto, Arimo, Fraunces and Tinos, the `paper-loading` utility with its keyframes, and the `scroll-fade-x` utility with its `@property` rules and keyframes.
