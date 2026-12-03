# libex

Local-first PWA for tracking home workouts: build custom workouts from an exercise library, schedule them across the week, run them with a built-in stopwatch and timers, and see what you've done.

No server, no accounts, no network calls — everything lives in your browser (IndexedDB). Your data never leaves your device.

## Features

- **Exercise library** — name, description, a photo (URL or file, resized client-side) and an optional video link.
- **Workout builder** — ordered slots with sets, reps *or* seconds, and optional rest.
- **Schedule** — weekly checkboxes plus one-off assignments to specific dates.
- **Run screen** — stopwatch that survives page reloads, per-set and rest timers with an end-of-rest cue, slot skipping. Finishing a run records an execution.
- **Week view** — a 7-day ribbon for the current week with done-marks.
- **Export / import** — a ZIP archive (`manifest.json` + photos) designed to be human- and LLM-readable: hand it to an AI for analysis and edits, then load it back. Use export as your backup — import replaces the full state.

## Install

Open the app in a mobile browser and add it to the home screen (iOS: Share → Add to Home Screen; Android/desktop Chrome: install prompt in the address bar). It works fully offline after the first load.

## Development

```bash
npm install
npm run dev        # dev server
npm run test       # vitest
npm run build      # type-check + production build (dist/)
npm run lint:layers
```

Deployed as a static site — any host with HTTPS works. The default build assumes GitHub Pages at the repository root path (override with `BASE_PATH=/ npm run build` for a domain root).
