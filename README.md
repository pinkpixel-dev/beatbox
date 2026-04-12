# BeatBox

<p align="center">
  <img src="logo.png" alt="BeatBox logo" width="250">
</p>

BeatBox is a VS Code sidebar extension by Pink Pixel that plays local audio files and renders a growing library of bundled visualizers inside a React-powered webview. This initial scaffold sets up the extension host, the webview build pipeline, a polished sidebar shell, playlist and transport basics, and the first normalized renderer based on `visualizers/pixel_party.html`.

The extension manifest is intentionally kept compatible with mainstream stable VS Code builds so the contributed Explorer view appears during normal `F5` testing.

## Current Scope

- VS Code activity bar container plus an Explorer sidebar section for BeatBox
- React + Vite + Tailwind v4 webview app bundled into the extension
- Minimal header-action UI with icon controls for create-playlist, add-track, delete mode, playlist, and settings
- The header now includes a dedicated `Create playlist` action before `Add track` so users can replace the current queue with a multi-song playlist in one step
- Compact blank-state launcher when no audio is loaded, with tighter button spacing so short sidebars still keep `Add Track`, `Create Playlist`, and `Settings` visible
- Playlist and settings shown as overlay panels instead of permanent sidebar blocks
- Local audio queue with drag-and-drop and file-picker ingestion
- Drag-and-drop playlist reordering inside the playlist overlay
- Tiny transport overlay anchored over the stage instead of consuming layout space below it
- Collapsible transport pod with volume so the user can minimize controls while music is playing
- Playlist overlay now uses its own internal scrollbar so long queues can be browsed without resizing the VS Code sidebar
- Playlist drag-and-drop now includes a visible grip, drop-target highlight, and edge auto-scroll so tracks can be reordered deeper in long queues
- Playlist rows now show a single truncated track title with ellipsis, and the extra filesize line has been removed to keep the queue compact
- Playlist rows and settings visualizer options now use a shorter vertical footprint so longer lists fit more items before scrolling
- The settings visualizer dropdown now keeps its own scrollbar visible again after the denser option sizing update, so lower visualizers remain reachable
- Playlist rows now use slightly tighter padding, and the grip dots have been nudged into a more centered position inside the handle
- The settings modal now scrolls internally when the sidebar gets shorter, while the visualizer dropdown keeps a readable stable menu height during vertical resize
- Visualizer rendering based on a fixed scene ratio so resize scales the composition instead of distorting it
- Canvas fitting constrained to an aspect-ratio box inside the available stage so vertical resize keeps the scene visible
- First imported track now follows a single load/play pipeline so it does not need a second import before BeatBox recognizes it
- First-click audio loading now attaches readiness listeners before forcing the media reload, so the first imported track consistently advances into the visualizer stage instead of waiting for a second `Add Track`
- The webview now mounts BeatBox without React `StrictMode`, preventing intermittent first-run remount resets that could bounce the UI back to the empty `Add Track` screen after pausing
- BeatBox now persists loaded-session metadata through the VS Code webview state API and caches imported files in IndexedDB, so an unexpected webview recreation can restore the visualizer session instead of dropping back to the home screen
- Playback controls now wait for the media element to enter a real playing state before swapping the UI to `Pause`
- Playlist creation now uses a dedicated multi-file picker while `Add Track` stays focused on single-song imports
- The transport overlay now includes a shuffle toggle that avoids replaying tracks until the full shuffled cycle is exhausted, keeps previous-track support through shuffle history, and shows a clear active highlight when shuffle is enabled
- The transport overlay now includes a repeat control with `off`, `repeat song`, and `repeat playlist` modes, plus a compact dropdown for switching modes in place, and `repeat song` now replays immediately when the track ends
- The transport progress bar now supports click-and-drag scrubbing so users can seek within the current song directly from the stage
- Twenty-one bundled visualizers are now available in the BeatBox picker, including the final current-phase ports `Aether Bloom`, `BBS Glitch`, `Chibi Meter`, and `Pixel Heartbeat`, with `Metallic Candy` still serving as the default install experience
- `BBS Glitch` now uses a denser terminal column field and no longer renders the large centered title text, so it fills the webview more naturally like a live CRT panel
- The settings visualizer picker now uses a compact custom dark BeatBox dropdown with its own scrollbar, and the obsolete `Engine`/`Mode` summary cards have been removed
- The `Metallic Candy` renderer now keeps its scene constants at module scope so the helper draw functions stay type-safe and free of TypeScript private-member access errors
- The webview build now runs an explicit TypeScript check before bundling, and the visualizer canvas shows an in-stage fallback card if a renderer throws during init, resize, or render
- Web Audio analyser pipeline for shared frequency/time-domain frame data
- Shared visualizer contract plus a complete current curated visualizer roster
- Documentation baseline, roadmap, inventory, and Apache 2.0 licensing

## Project Layout

```text
.
|-- src/                  # Extension host source
|-- media/                # Extension icon and static assets
|-- webview-ui/           # React/Vite sidebar app
|-- visualizers/          # Source HTML visualizer archive to migrate from
|-- README.md
|-- CHANGELOG.md
|-- OVERVIEW.md
|-- ROADMAP.md
`-- VISUALIZER_INVENTORY.md
```

## Development

```bash
npm install
npm run build
```

Useful commands:

- `npm run build` builds the webview UI and the extension host
- `npm run typecheck:webview` runs the dedicated React/webview TypeScript pass without bundling
- `npm run watch` watches extension TypeScript
- `npm run watch:webview` rebuilds the webview bundle on change
- `npm run watch:all` runs both watch tasks in parallel from the terminal
- `npm run package` builds BeatBox and writes a `.vsix` into `dist/`

To run the extension in VS Code:

1. Open the repo in VS Code.
2. Run `npm install`.
3. Press `F5` and choose `Run BeatBox Extension` for a build-first launch.
4. If you want rebuilds while you edit, choose `Run BeatBox Extension With Watches` instead.
5. In the Extension Development Host, find BeatBox either:
   - in the Activity Bar as its own BeatBox icon, or
   - in the Explorer sidebar as a `BeatBox` section
6. Use the header icons to create a playlist, add a single track, open the playlist, or open settings.
7. Test playback, playlist reordering, and visualizer scaling in the main stage.

## Bundled Visualizers

BeatBox's current shipped visualizer roster is complete for this phase and includes:

- `Aether Bloom`
- `BBS Glitch`
- `Bubblegum Bliss`
- `Chibi Meter`
- `Confetti Blast`
- `Cosmic Nebula`
- `Kaleidoscope`
- `Liquid Crystal`
- `Lumenade`
- `Metallic Candy`
- `Mind Pulse`
- `Neural Synapse`
- `Pixel Heartbeat`
- `Pixel Party`
- `Radial Void`
- `Rainbow Waveform`
- `Sonic Candy`
- `Starfield`
- `Synth Board`
- `Synthwave`
- `Unicorn Magic`

Archived source experiments like `sonic_sphere.html` and `swirling_binary.html` are not part of the current shipped roster.

## VS Code Debugging

Workspace debug files are included in `.vscode/`:

- `.vscode/launch.json` adds ready-to-run extension host launch configs
- `.vscode/tasks.json` adds the build task and background watch tasks used by `F5`

The default `F5` flow now works without any manual launch configuration.

## Smoke Test

Use this quick first-run checklist after pressing `F5`:

1. Confirm VS Code opens an Extension Development Host window without build errors.
2. Confirm `BeatBox` appears in the Explorer sidebar as its own section.
3. Confirm the BeatBox activity bar icon also appears in the left rail.
4. Open either BeatBox view and verify the branded UI loads instead of the fallback build warning.
5. Confirm the empty state stays minimal and keeps `Add Track`, `Create Playlist`, and `Settings` visible even in a shorter sidebar.
6. Use `Add Track` and confirm a single imported file moves BeatBox into the fullscreen visualizer layout.
7. Use `Create Playlist`, select multiple audio files at once, and confirm the queue is replaced with the new playlist in one action.
8. Open the playlist overlay and verify the track list becomes scrollable instead of forcing the whole sidebar to grow taller.
9. Confirm long track names truncate with an ellipsis inside the playlist row instead of overflowing sideways, and that the filesize is no longer shown.
10. Add enough tracks to exceed the playlist panel height and confirm the rows keep a stable height while the overlay itself scrolls vertically instead of squishing the items.
11. Confirm the playlist overlay no longer shows an unnecessary horizontal scrollbar and still allows vertical scrolling through the queue.
12. Drag a track near the top or bottom of the playlist overlay and confirm the list auto-scrolls so longer queues can still be reordered.
13. Toggle delete mode with the trash icon, scroll through the playlist, and confirm clicking a track removes it.
14. Open `Settings` and verify the visualizer selector, autoplay toggle, repeat selector, and shuffle toggle respond.
15. Expand the visualizer dropdown in `Settings` and confirm the menu uses the dark BeatBox theme, the text stays compact, the option rows are denser, and a scrollbar remains visible so lower visualizers are still reachable.
16. Shrink the sidebar vertically and confirm the settings modal itself becomes scrollable so `Autoplay`, `Repeat`, and `Shuffle` remain reachable without resizing back taller.
17. Confirm the visualizer dropdown keeps a readable menu height while the window gets shorter instead of collapsing into a tiny strip.
18. Confirm the `Engine` and `Mode` cards are no longer present in the settings modal.
19. Toggle shuffle from the transport controls and confirm advancing tracks randomizes playlist playback without replaying an already-heard song until the shuffled cycle is exhausted, while `Previous` still walks back through shuffle history.
20. Confirm the shuffle icon gains the bright pink active treatment when shuffle is on and returns to the neutral treatment when shuffle is off.
21. Open the repeat dropdown from the transport controls and verify `Repeat Off`, `Repeat Song`, and `Repeat Playlist` can all be selected.
22. Confirm `Repeat Song` immediately starts the same track again when it ends without needing another `Play` click.
23. Confirm `Repeat Playlist` restarts the playlist after the final track, including starting a fresh non-repeating shuffle cycle when shuffle is also enabled.
24. Click and drag across the transport progress bar and confirm the current song seeks immediately to the chosen position.
25. Resize the sidebar and confirm the visualizer composition scales proportionally instead of visibly stretching or re-spacing itself.
26. Confirm the first imported track loads on the first try, switches the UI out of the empty state immediately, and that BeatBox either begins playback immediately or shows `Start Playing` instead of a false `Pause` state.
27. Pause the first imported track and confirm BeatBox stays on the visualizer screen so `Play` can resume the same track.
28. Let the first imported track play for a few seconds and confirm BeatBox does not unexpectedly fall back to the empty home screen.
29. Collapse and expand the transport pod, then adjust volume from the stage overlay.
30. Temporarily break a visualizer during development and confirm BeatBox shows the in-stage renderer fallback instead of blanking the whole stage.
31. Switch through the full bundled roster, especially `Aether Bloom`, `BBS Glitch`, `Chibi Meter`, and `Pixel Heartbeat`, and confirm each visualizer mounts, animates, and reacts to playback without breaking transport or queue state.

## Design Direction

The first pass leans into Pink Pixel branding with a deep midnight base, pink-to-purple action surfaces, and a poster-like top section instead of generic card grids. The webview is intentionally built as an extension shell, not a standalone mini-site, so the visualizer stage stays dominant while controls remain quick to scan.

## Next Steps

- Add smoke coverage for visualizer swapping across the full shipped roster now that the current curated set is complete
- Keep the archived non-roster experiments deferred until there is a clear product reason to bring them into BeatBox
- Introduce message passing between the extension host and the webview for extension-backed preferences
- Add real extension preference persistence for autoplay, loop, shuffle, collapsed transport state, and default visualizer selection
- Add regression coverage around the dedicated `Create Playlist` multi-file import flow and shuffle traversal
- Add a targeted smoke test around first-import behavior in the VS Code webview so this regression stays locked down
- Add a matching smoke test around first-run pause/resume so the visualizer screen cannot regress back to the empty state
- Add a smoke test that simulates unexpected webview recreation and verifies the queue restores from cached session state
- Add tests and packaging polish for Marketplace distribution
