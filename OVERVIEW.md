# BeatBox Overview

## What This Repo Is

BeatBox is a VS Code extension project that turns the sidebar into a local music player and visualizer surface. The extension host contributes a dedicated activity bar container and a single webview view. The webview contains the application UI, audio engine wiring, queue management, and the visualizer runtime.

## Architecture

### Extension Host

- `src/extension.ts` activates the extension and registers the sidebar provider.
- BeatBox now contributes the same webview experience in two VS Code locations: its own activity bar container and an Explorer sidebar section.
- `src/BeatBoxViewProvider.ts` resolves the webview, scopes local resource roots, emits CSP-safe HTML, and serves the built Vite assets.
- `.vscode/launch.json` and `.vscode/tasks.json` provide `F5` debugging support for launching the Extension Development Host.
- The extension manifest targets a stable VS Code engine range so the contributed views can appear in regular development-host testing.
- `.vscodeignore` now trims packaging contents so `npm run package` can reliably produce a smaller `.vsix`.

### Webview App

- `webview-ui/` is a standalone React + TypeScript app built with Vite.
- Tailwind v4 is integrated through the official Vite plugin.
- The shell now uses a compact header-action pattern instead of persistent explainer panels.
- The header action row now includes a dedicated create-playlist control ahead of add-track so a new multi-song queue can replace the current playlist in one move.
- When no tracks are loaded, the view stays intentionally sparse with a compact launcher whose tighter spacing keeps `Add Track`, `Create Playlist`, and `Settings` visible in shorter sidebars.
- When tracks exist, the visualizer stage becomes the dominant surface and playlist/settings move into overlays.
- Playback controls now sit as a compact overlay inside the stage instead of reserving a dedicated footer band.
- The transport overlay is now collapsible, includes inline volume, and exposes a shuffle toggle that avoids replaying tracks until the current shuffle cycle is exhausted while still keeping a previous-track history.
- The shuffle control now gains a bright Pink Pixel active treatment when enabled so the transport state reads clearly at a glance.
- The transport now also exposes a compact repeat-mode dropdown so users can switch between repeat-off, repeat-song, and repeat-playlist without leaving the stage, and repeat-song immediately restarts playback when the current track finishes.
- The stage transport progress bar now doubles as a seek control, allowing click and drag scrubbing through the current song.
- The playlist overlay is now a constrained panel with its own scrollbar, so long queues and delete-mode browsing do not require resizing the VS Code window.
- Playlist rows now render as a single-line truncated title without a filesize sublabel, which keeps the queue compact and prevents sideways overflow from introducing a horizontal scrollbar.
- The playlist panel now uses a fixed capped height with a vertical flex stack so queue rows retain a stable height and the list scrolls instead of collapsing when more tracks are added.
- Playlist reordering now shows a dedicated drag grip, highlights the current drop target, auto-scrolls the list when a dragged item nears the top or bottom edge of the overlay, and uses a slightly tighter row treatment for a cleaner compact queue.
- The settings modal now uses a compact custom visualizer dropdown instead of the browser-native `<select>`, keeps its lower controls inside an internal scroll region when the sidebar height shrinks, preserves a visible internal dropdown scrollbar, uses denser option rows, and removes the obsolete `Engine`/`Mode` info cards.
- Pixel Party now renders from a fixed logical scene so resizing scales the whole composition more consistently.
- The canvas is fit inside an aspect-ratio box within the stage so the visualizer can scale down vertically without overflowing the webview.
- The first-load playback path now runs through a single active-track synchronization flow so importing a track does not double-load the audio element.
- The first-import load path now registers media readiness listeners before reloading the element, which removes the remaining race where the first `Add Track` could leave BeatBox on the empty state until a second attempt.
- The webview root no longer uses React `StrictMode`, which avoids development-time remount cycles that were destabilizing first-run pause/resume behavior inside the VS Code webview.
- The webview now snapshots queue/session metadata with `getState`/`setState` and stores imported `File` objects in IndexedDB, allowing BeatBox to rebuild the loaded session if VS Code recreates the webview unexpectedly.
- Playback UI state now follows real media events instead of optimistic toggles, which keeps the `Start Playing` fallback visible when autoplay does not actually begin.
- The webview build now runs a dedicated TypeScript pass before bundling so visualizer module mistakes are caught earlier.
- The playback layer handles file drop, single-track imports, create-playlist bulk imports, queue state, transport controls, analyser setup, visualizer selection, delete mode, scrollable playlist browsing, single-line queue title truncation, drag-reorder with auto-scroll feedback, non-repeating shuffle cycles, repeat modes with immediate repeat-song restart, shuffle history, and playback-intent handoff across track changes.

### Visualizer Runtime

- `webview-ui/src/types.ts` defines the shared `VisualizerModule`, `VisualizerInstance`, and `VisualizerFrame` contract.
- `webview-ui/src/visualizers/index.ts` is the registry entry point.
- `webview-ui/src/components/VisualizerCanvas.tsx` now guards renderer init/resize/render failures and surfaces an in-stage fallback message instead of silently blanking the visualizer area.
- The current shipped BeatBox roster now contains twenty-one visualizers: `Aether Bloom`, `BBS Glitch`, `Bubblegum Bliss`, `Chibi Meter`, `Confetti Blast`, `Cosmic Nebula`, `Kaleidoscope`, `Liquid Crystal`, `Lumenade`, `Metallic Candy`, `Mind Pulse`, `Neural Synapse`, `Pixel Heartbeat`, `Pixel Party`, `Radial Void`, `Rainbow Waveform`, `Sonic Candy`, `Starfield`, `Synth Board`, `Synthwave`, and `Unicorn Magic`.
- `webview-ui/src/visualizers/aetherBloom.ts` ports the radial bloom field into the shared runtime with a centered pulsar, spectral spokes, and BeatBox-friendly fixed-scene scaling.
- `webview-ui/src/visualizers/bbsGlitch.ts` ports the ANSI terminal renderer into the shared runtime with CRT scanlines, denser glyph columns, starfield drift, a lightweight glitch pass, and no oversized centered title banner.
- `webview-ui/src/visualizers/chibiMeter.ts` ports the character meter concept into the shared runtime with animated sprite mascots perched on reactive gradient bars.
- `webview-ui/src/visualizers/confettiBlast.ts` now keeps its bubble field centered around the burst core and uses a larger center glow so the BeatBox version better matches the original composition.
- `webview-ui/src/visualizers/lumenade.ts` now focuses on sparse reactive glow splashes without the extra bottom bars, bringing it closer to the original softer light field.
- `webview-ui/src/visualizers/metallicCandy.ts` ports the metallic candy meter into the shared renderer contract, is now the default selection, has been tuned to reduce harsh flashing, and keeps its shared scene constants at module scope so helper functions can reuse them without TypeScript visibility issues.
- `webview-ui/src/visualizers/pixelParty.ts` is the first normalized renderer, ported from the archived HTML source into a pure canvas module with no embedded upload UI or standalone page controls.
- `webview-ui/src/visualizers/pixelHeartbeat.ts` ports the pixel-heart scene into the shared runtime with layered floating hearts, a pulsing center heart, beat particles, and a retro stereo meter.
- `webview-ui/src/visualizers/rainbowWaveform.ts` now pushes a brighter beam field and stronger waveform glow so the BeatBox version reacts more like the original renderer.

## Initial Decisions

- v0.1 supports local-file playback only.
- The webview owns the `AudioContext`, `AnalyserNode`, queue, and playback lifecycle.
- Visualizers consume shared analyser buffers instead of creating their own playback stack.
- The first migration target is a canvas-only renderer to prove the module contract before tackling more complex WebGL sources.

## Risks To Address Next

- The current scaffold still keeps user preferences inside the webview state layer rather than real extension settings, so workspace- or user-level preference sync is not in place yet.
- No automated tests are in place yet.
- Audio file data stays transient in-memory; there is no workspace-backed media library yet.
- First-import behavior still needs dedicated smoke coverage in an actual VS Code webview so future playback refactors cannot quietly regress it.
- The new create-playlist replacement flow and shuffle-history traversal also need dedicated regression coverage in the Extension Development Host.
- The new repeat-mode and non-repeating shuffle-cycle behavior also needs dedicated regression coverage so playlist-end behavior stays predictable as more transport features land.
- First-run pause/resume also needs dedicated smoke coverage in the Extension Development Host because webview-specific remount quirks are easy to miss in a plain browser.
- Unexpected webview recreation should now be survivable, but it still needs explicit regression coverage so the IndexedDB-backed restore path stays healthy.
- The current curated BeatBox roster is complete for now; remaining archived experiments such as `sonic_sphere.html` and `swirling_binary.html` stay deferred until there is a clear product reason to ship them.
