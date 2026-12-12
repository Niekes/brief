# Dictation stays on the device where it can

brief recognises a Dictation with a speech model that runs in the browser (aicn's `useSpeechToText`, Parakeet through `parakeet.js`). The model is downloaded once, from Hugging Face, after the writer confirms its size (about 0.7 GB on the CPU, 1.2 GB on the GPU), and is kept in the browser's cache from then on. The audio never leaves the device. Where the model cannot run, phones and tablets, the browser's own speech recognition (`browserFallback`) hears the Dictation instead, but only after the writer agrees, once, in a dialog that says their speech goes to the browser's maker (Google in Chrome, Apple in Safari). Where the browser has no recognition either, the app shows no Dictation button.

The speech engine's WebAssembly runtime (onnxruntime-web, 15–30 MB a file) is served from brief's own origin rather than from jsDelivr, which parakeet.js falls back to, so Hugging Face is the only other host a Dictation ever contacts. The runtime is too large for the precache of ADR 0006 and stays out of it; the service worker caches it on the first Dictation, so after one Dictation online, Dictation works offline too.

## Considered options

- **No Dictation where the model cannot run**: the first choice, replaced. It kept every word on the device, but left phones and tablets without Dictation. The fallback now runs there, behind the writer's consent.
- **The browser's fallback without asking**: rejected. Chrome sends the audio to Google and Safari to Apple; a letter is often private, and nothing else of the letter, the Draft included, ever leaves the device, so the writer must know before speaking.
- **A speech service of our own**: rejected. brief has no server, and the audio would leave the device all the same.

## Consequences

- On phones and tablets the speech leaves the device, once the writer agreed. The consent is kept in `localStorage` (`dictation-browser`); clearing the site's data asks again.
- The first Dictation costs a large download; the confirm dialog names its size and source before anything is fetched. The app offers no way to remove the model; clearing the site's data in the browser does.
- The runtime is fetched on the first Dictation, not with the precache; only the speech worker (about 0.5 MB) joins the first visit's download of ADR 0006.
- On the GPU the Dictation pill shows the words heard so far while the writer speaks; on the CPU the model is not fast enough for that, and the text shows only when the writer stops. Either way it lands in the letter once, at the stop.
