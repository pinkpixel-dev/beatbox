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
- The transport overlay is now collapsible, includes inline volume, and exposes a shuffle toggle that randomizes playlist playback while keeping a previous-track history.
- The settings modal now uses a compact custom visualizer dropdown instead of the browser-native `<select>`, which avoids unreadable white option menus inside the VS Code webview, keeps long visualizer lists scrollable, and removes the obsolete `Engine`/`Mode` info cards.
- Pixel Party now renders from a fixed logical scene so resizing scales the whole composition more consistently.
- The canvas is fit inside an aspect-ratio box within the stage so the visualizer can scale down vertically without overflowing the webview.
- The first-load playback path now runs through a single active-track synchronization flow so importing a track does not double-load the audio element.
- The first-import load path now registers media readiness listeners before reloading the element, which removes the remaining race where the first `Add Track` could leave BeatBox on the empty state until a second attempt.
- The webview root no longer uses React `StrictMode`, which avoids development-time remount cycles that were destabilizing first-run pause/resume behavior inside the VS Code webview.
- The webview now snapshots queue/session metadata with `getState`/`setState` and stores imported `File` objects in IndexedDB, allowing BeatBox to rebuild the loaded session if VS Code recreates the webview unexpectedly.
- Playback UI state now follows real media events instead of optimistic toggles, which keeps the `Start Playing` fallback visible when autoplay does not actually begin.
- The playback layer handles file drop, single-track imports, create-playlist bulk imports, queue state, transport controls, analyser setup, visualizer selection, delete mode, drag-reorder, shuffle history, and playback-intent handoff across track changes.

### Visualizer Runtime

- `webview-ui/src/types.ts` defines the shared `VisualizerModule`, `VisualizerInstance`, and `VisualizerFrame` contract.
- `webview-ui/src/visualizers/index.ts` is the registry entry point.
- `webview-ui/src/visualizers/metallicCandy.ts` ports the metallic candy meter into the shared renderer contract, is now the default selection, and has been tuned to reduce harsh flashing.
- `webview-ui/src/visualizers/pixelParty.ts` is the first normalized renderer, ported from the archived HTML source into a pure canvas module with no embedded upload UI or standalone page controls.

## Initial Decisions

- v0.1 supports local-file playback only.
- The webview owns the `AudioContext`, `AnalyserNode`, queue, and playback lifecycle.
- Visualizers consume shared analyser buffers instead of creating their own playback stack.
- The first migration target is a canvas-only renderer to prove the module contract before tackling more complex WebGL sources.

## Risks To Address Next

- The current scaffold keeps playback state entirely inside the webview, so preferences do not persist across window reloads yet.
- No automated tests are in place yet.
- Audio file data stays transient in-memory; there is no workspace-backed media library yet.
- First-import behavior still needs dedicated smoke coverage in an actual VS Code webview so future playback refactors cannot quietly regress it.
- The new create-playlist replacement flow and shuffle-history traversal also need dedicated regression coverage in the Extension Development Host.
- First-run pause/resume also needs dedicated smoke coverage in the Extension Development Host because webview-specific remount quirks are easy to miss in a plain browser.
- Unexpected webview recreation should now be survivable, but it still needs explicit regression coverage so the IndexedDB-backed restore path stays healthy.
- More visualizers still need cleanup and migration inventory detail before broader parity claims.
