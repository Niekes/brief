# Updates wait until no one is interrupted

brief works offline as a PWA: a service worker (vite-plugin-pwa, Workbox) precaches every file the app can need, the PDF engine, the pdf.js worker and all Built-in fonts included. A new service worker does not take over on its own (`registerType: "prompt"`). The running page keeps its old cache, so a font chunk it loads later is still the one its code expects. The app itself activates the waiting worker and reloads, silently, as soon as that interrupts no one: before the writer's first input since the page loaded, while the tab is hidden, or after 60 seconds without input. Only while none of these holds does the header show a button to apply the Update. The letter survives the reload because it is kept as the Draft.

The app looks for an Update when it loads, when the tab becomes visible, when the network comes back, and every hour.

## Considered options

- **Take over at once (`skipWaiting`, `autoUpdate`)**: rejected. The new worker deletes the old precache while the old page still runs; its next lazy font import asks for a hash that exists neither in the cache nor on the server, and the app breaks.
- **Wait for every tab to close**: rejected. A tab left open for days would never get an Update.
- **Always ask with a prompt**: rejected. Most Updates can be applied without the writer noticing; a button for each one trains people to ignore it.

## Consequences

- The first visit downloads about 7 MB up front, so the app works offline even for features not used yet. This amends ADR 0005 for the app: the service worker fetches every Built-in font in the background after the first paint; the page itself still loads each font on demand.
- Reloading without losing work depends on the Draft being written before the reload; anything that adds state to the letter must add it to the Draft too.
- GitHub Pages cannot set cache headers; this is fine because browsers fetch the service worker script past the HTTP cache by default.
