# BeatBox Plan From `CONCEPT.md` + Existing HTML Visualizers

## Status Update

- [x] Phase 0 scaffold started: extension host, sidebar webview, and React/Vite webview app are now in place.
- [x] Initial visualizer runtime contract created.
- [x] First renderer ported from source HTML: `pixel_party`.
- [x] VS Code workspace debug configuration added for `F5` launch testing.
- [x] Explorer sidebar view added so BeatBox appears as a visible section after install.
- [x] Stable VS Code engine compatibility adjusted so the view contributions can actually load in common dev-host builds.
- [x] Top-of-sidebar controls added for loading audio, clearing the queue, opening settings, and selecting the active visualizer.
- [x] UI simplified into a visualizer-first shell with blank-state actions, modal playlist/settings panels, and icon-based header controls.
- [x] Transport controls moved into a stage overlay and Pixel Party shifted to fixed-scene scaling to improve resize behavior.
- [x] Added a first-play `Start Playing` overlay and tightened narrow-sidebar layout constraints.
- [x] Canvas fit updated to preserve visibility on vertical resize, and first-load playback now attempts to start directly from import.
- [ ] Remaining visualizers still need audit and batching.

## Summary
Build BeatBox as a VS Code sidebar extension with a React/Vite webview that owns all audio playback, playlist, transport, and visualizer selection. Port the current `visualizers/*.html` collection into a normalized renderer library, with launch scope set to all current visualizers and cleanup focused on removing embedded website/UI text, upload prompts, status labels, and other standalone-page controls so each visualizer becomes a pure render surface.

## Key Changes
### Product direction
- Keep the `CONCEPT.md` extension vision, but expand Phase 4 into a dedicated normalization/migration track because the source library is inconsistent in UI, audio setup, and dependencies.
- Treat visualizers as render modules, not mini apps. BeatBox owns file loading, play/pause, queueing, track metadata, and visualizer switching.
- Launch with the full current visualizer catalog, but organize work into batches so the extension can grow toward completion without blocking architecture decisions.

### Visualizer normalization
- Create a shared visualizer contract, for example:
  - `id`, `name`, `theme/tags`
  - `init(container, context)`
  - `render(frame)`
  - `resize(width, height)`
  - `dispose()`
- Standardize each ported visualizer to consume shared analyser/frame data from the app instead of creating its own `AudioContext`, file input, microphone flow, or playback element.
- Remove embedded UI/content from source files:
  - upload buttons, start buttons, play/pause buttons, mic buttons
  - “Now Playing”, “Upload audio”, “Ready”, status badges, score/HUD text, footers, hints, owner/site copy
  - drag-and-drop overlays and standalone page instructions
- Preserve visual identity and animation math, but move visualizer-specific tunables into config objects instead of DOM controls where possible.
- Split visualizers into implementation buckets before porting:
  - 2D canvas-only visualizers
  - WebGL/Three.js visualizers
  - complex multi-canvas/HUD-heavy visualizers that need heavier extraction
- Replace CDN/import-map dependencies with bundled project dependencies so the webview is self-contained and CSP-safe.

### Extension and frontend architecture
- Scaffold a VS Code extension host plus a `webview-ui` React app built with Vite and styled to match the Pink Pixel brand while staying cleaner than the original standalone pages.
- Build a shell layout with:
  - visualizer selector
  - transport controls
  - playlist queue
  - canvas/render stage
- Add a shared audio engine that provides:
  - playlist state
  - current track state
  - analyser frequency/time-domain buffers
  - playback lifecycle and cleanup
- Add a visualizer registry so the selector can mount/unmount renderers safely and cancel loops on swap.
- Add a migration inventory document that tracks each visualizer’s status, dependency type, cleanup complexity, and parity notes.

### Delivery roadmap
- Phase 0: Project setup
  - scaffold extension + webview app
  - define build pipeline, CSP, asset strategy, and visualizer API
- Phase 1: Core playback shell
  - playlist, drag/drop, transport, analyser hook, render stage
- Phase 2: Source audit and batching
  - classify all current visualizers by complexity and dependency type
  - document cleanup requirements for each file
- Phase 3: Port canvas-first visualizers
  - migrate simpler 2D renderers first to prove the architecture
- Phase 4: Port Three.js/WebGL visualizers
  - bundle dependencies and convert page scripts into managed modules
- Phase 5: Port complex interactive visualizers
  - remove embedded controls/HUDs and keep only rendering logic
- Phase 6: Polish and ship
  - performance tuning, accessibility, error states, empty states, docs, packaging

## Public APIs / Interfaces / Types
- Add a shared `VisualizerModule` interface for all renderers.
- Add a shared `VisualizerFrame` shape containing analyser data, dimensions, time, DPR, playback state, and optional theme values.
- Add a visualizer registry/manifest used by the UI dropdown and migration inventory.
- Keep microphone/live-input APIs out of v1 scope; the app interface only needs local file playback for now.

## Test Plan
- Verify the extension webview loads in the VS Code sidebar and retains state when hidden.
- Verify local audio files can be dropped/loaded, played, paused, skipped, and cleaned up without leaking object URLs or animation loops.
- Verify visualizer switching unmounts the previous renderer cleanly and does not leave orphaned RAF/WebGL resources behind.
- Verify every ported visualizer renders without embedded source-page controls or leftover instructional text.
- Verify bundled dependency visualizers work without remote CDN access.
- Verify resize behavior, high-DPI rendering, and performance under repeated visualizer swaps.
- Verify representative visualizers from each bucket:
  - simple canvas
  - multi-layer canvas
  - Three.js/WebGL
  - previously HUD-heavy/interactive source file

## Assumptions and Defaults
- Launch scope is all current visualizers in `visualizers/`.
- Audio input for BeatBox v1 is local file playback only.
- Source-file mic, test-tone, and standalone page controls are removed rather than adapted.
- Visual parity is the goal, not source-code parity; render logic may be restructured significantly to fit the shared module system.
- Documentation should be created and maintained alongside implementation, including `README.md`, `CHANGELOG.md`, `OVERVIEW.md`, `ROADMAP.md`, and a visualizer migration inventory.
