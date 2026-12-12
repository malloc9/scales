# Scales

Static web app: scale visualizer + chord-to-scale suggestor. Vite + TypeScript, no framework.

- **Visualizer** — pick root and scale; piano (2 octaves), guitar or bass fretboard (standard tuning, frets 0–15, note names or degrees), chromatic interval strip, step formula, circle of fifths (scale notes highlighted, parent key + key signature for modes; click a key to jump to it), diatonic chords (7-note scales). Click keys/frets/chords to hear them.
- **Suggestor** — build chords; lists scales containing every chord tone, grouped by pitch collection, with each chord's Roman numeral. Close matches (one note outside) listed separately.

State lives in the URL query, so links are shareable.

## Develop

```sh
npm install
npm run dev      # local server
npm test         # theory unit tests
npm run build    # typecheck + bundle to dist/
```

Scales and chord qualities are data in `src/catalog.ts`; theory logic in `src/theory.ts`.

## Deploy

Push to `main` on a GitHub repo named `scales`. In repo Settings → Pages, set Source to **GitHub Actions**. The workflow in `.github/workflows/deploy.yml` tests, builds and publishes. If the repo name differs, change `base` in `vite.config.ts`.
