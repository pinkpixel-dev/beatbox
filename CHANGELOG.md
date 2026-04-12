# Changelog

## 2026-04-12

- Added a screenshot gallery to `README.md` using the current BeatBox captures for featured visualizers plus the playlist and settings overlays.
- Fixed the playlist delete-mode bug where closing the playlist window could leave delete mode active and cause later track clicks to remove songs instead of selecting them.
- Changed both `Add Track` entry points to allow multi-select bulk append, while `Create Playlist` still replaces the queue with a fresh selection.
- Added `Solar Flare` to the shipped BeatBox visualizer roster and wired the docs to reflect the new bundled renderer.
- Reworked `README.md` so it reads like a VS Code Marketplace listing, including release-facing feature copy, privacy/scope notes, installation context, and the updated twenty-two visualizer roster.
- Polished Marketplace packaging metadata in `package.json`, including gallery banner branding, stronger search keywords, Visualization categorization, and a `vscode:prepublish` build path for release packaging.
- Validated the release packaging flow by generating and inspecting the `.vsix` contents from `npm run package`.
- Refreshed `OVERVIEW.md`, `ROADMAP.md`, `PLAN.md`, `VISUALIZER_INVENTORY.md`, and `VISUALIZER_LIST.md` so the project docs consistently reflect `Solar Flare`, the current shipped lineup, and release-readiness status.
- Tuned `BBS Glitch` with denser ANSI bar columns so it fills the webview better, and removed the large centered `ANSI BBS GLITCH` title text.
- Tuned `Chibi Meter` so the bars are wider, the sprite mascots render larger, and inactive low-end characters no longer linger across the dead tail of the meter.
- Ported the final four current-phase visualizers into the shared BeatBox runtime: `Aether Bloom`, `BBS Glitch`, `Chibi Meter`, and `Pixel Heartbeat`.
- Updated the visualizer registry to include the full shipped roster and removed the stray duplicate `Pixel Party` registry entry.
- Refreshed `README.md`, `OVERVIEW.md`, `ROADMAP.md`, `VISUALIZER_LIST.md`, and `VISUALIZER_INVENTORY.md` so the docs now reflect the actual complete current visualizer lineup and the archived non-roster holdouts.
- Made the playlist overlay a constrained modal with its own scrollbar so long queues can be browsed in-place without resizing the BeatBox sidebar.
- Improved playlist drag-and-drop with a visible grip, drop-target highlight, and edge auto-scroll so tracks can be reordered through longer playlists more reliably.
- Kept delete mode inside the same scrollable playlist overlay so tracks deeper in the queue can be reached and removed without resizing the window.
- Simplified playlist rows to title-only labels with ellipsis truncation and removed the extra filesize line so long names no longer force a horizontal scrollbar.
- Fixed the playlist panel sizing so rows keep a stable height and overflow vertically instead of compressing as more tracks are added, and tightened the playlist plus settings option row heights for a denser list view.
- Restored the settings visualizer dropdown scrollbar after the density update by letting the settings modal show overflow, and prevented playlist rows from shrinking inside the scroll column.
- Tightened the playlist row padding a bit more and nudged the drag-grip dot matrix down and right for cleaner handle alignment.
- Reworked the settings layout so the modal itself scrolls when the sidebar gets shorter, while the visualizer dropdown keeps a stable readable menu height during vertical resize.

## 2026-04-10

- Scaffolded the initial BeatBox VS Code extension structure with a registered sidebar view, activity bar container, and CSP-safe webview loader.
- Added a React + Vite + Tailwind webview app with Pink Pixel-branded sidebar UI, playlist controls, file ingestion, and shared Web Audio analyser plumbing.
- Migrated the first source visualizer into a normalized renderer module: `Pixel Party`.
- Added repo metadata and project docs including `README.md`, `OVERVIEW.md`, `ROADMAP.md`, `VISUALIZER_INVENTORY.md`, and `LICENSE`.
- Added VS Code workspace launch and task configuration so `F5` can open an Extension Development Host for BeatBox testing.
- Added a second BeatBox webview contribution in the Explorer sidebar so the extension is visible there immediately after install.
- Lowered the VS Code engine requirement so stable builds can load the extension and contribute the BeatBox sidebar views during testing.
- Reworked the BeatBox webview into a more usable sidebar app with a top control bar, settings panel, queue actions, and improved playlist behavior.
- Simplified the UI into a visualizer-first layout with icon-only header actions, overlay playlist/settings panels, and more natural stage scaling during sidebar resize.
- Moved transport controls into a small stage overlay and changed Pixel Party to render from a fixed scene ratio so sidebar resize scales the visualizer more naturally.

## 2026-04-11

- Split the import flow into `Add Track` for single-song picks and `Create Playlist` for multi-file playlist creation, including queue replacement from the header and empty-state launcher.
- Tightened the empty-state launcher spacing and button sizing so the home actions stay visible in shorter sidebar heights.
- Added a shuffle toggle to the transport controls and settings, with random next-track behavior plus previous-track traversal through shuffle history.
- Compacted the settings visualizer selector, reduced dropdown text sizing, added an internal scrollbar for long visualizer lists, and removed the obsolete `Engine` and `Mode` cards.
- Tightened the sidebar layout so narrow widths do not push the stage off-screen as easily.
- Changed the empty state into a compact launcher panel.
- Added a `Start Playing` stage overlay to make first-run playback more reliable when autoplay does not immediately engage.
- Changed the canvas fit logic to constrain the visualizer to an aspect-ratio box inside the stage so shrinking vertically keeps the scene visible.
- Updated the first-load playback path to try playing the imported track directly from the file-selection flow.
- Shrunk the stage transport overlay, added collapse/expand support, and added inline volume control.
- Added explicit pending-start handling so the start overlay can appear when the first playback attempt still needs another gesture.
- Ported `Metallic Candy` into the visualizer registry and made it the default renderer for fresh installs.
- Softened `Metallic Candy` bar highlights and peak behavior to reduce the flashing/strobe feel.
- Added a cleaned-up `npm run package` flow that builds the extension and writes a `.vsix` into `dist/`.
- Fixed the first-import playback race so BeatBox no longer tries to load the same track from both the file handler and the active-track effect.
- Changed playback state to follow real media events and playback intent, which restores the `Start Playing` fallback instead of leaving the UI stuck on a silent visualizer with a false `Pause` icon.
- Fixed the remaining first-click import regression by waiting for media readiness with listeners attached before `audio.load()`, so the first selected track now advances into the visualizer stage instead of appearing to do nothing until a second import.
- Expanded audio-file detection to accept common music file extensions even when the webview reports an empty MIME type for the selected file.
- Removed React `StrictMode` from the webview root to stop intermittent first-run remount resets that could drop BeatBox back to the empty `Load Audio` screen after pausing.
- Added webview session restoration backed by VS Code `getState`/`setState` plus IndexedDB-cached audio files so unexpected webview recreation can restore the loaded BeatBox session instead of falling back to the empty home screen.
- Added a dedicated header icon to start a new playlist, giving users an explicit way to clear a restored session before loading different tracks.
- Replaced the settings visualizer native `<select>` with a custom BeatBox-themed dropdown so the expanded menu no longer renders as a white popup with low-contrast options inside the VS Code webview.
- Moved `Metallic Candy` scene and smoothing constants to module scope so the shared draw helpers no longer trip TypeScript private static access errors in the editor.
- Added a dedicated `npm run typecheck:webview` pass and folded it into `npm run build` so webview and visualizer TypeScript issues are caught before bundling.
- Added an in-stage visualizer fallback card so renderer init, resize, or render failures surface as a readable BeatBox error instead of a blank stage.
- Highlighted the shuffle transport icon with a bright pink active treatment so users can tell at a glance when shuffle is enabled.
- Audited the archived visualizer sources into migration buckets and refreshed the roadmap to prioritize the next safe visualizer ports and remaining shell-hardening work.
- Reworked shuffle playback so BeatBox does not replay already-heard tracks during the current shuffled cycle until every other track has been played.
- Added repeat modes for `off`, `repeat song`, and `repeat playlist`, including a compact transport dropdown and matching settings control.
- Made the stage progress bar interactive so users can click or drag it to seek within the current song.
- Fixed `Repeat Song` so BeatBox now immediately replays the current track when it ends instead of waiting for another manual `Play` click.
- Ported `Confetti Blast`, `Lumenade`, and `Rainbow Waveform` into the shared visualizer runtime, bringing the bundled BeatBox visualizer set up to five options.
- Updated the roadmap and inventory to mark the three easy single-canvas ports complete and document their integration notes.
- Tuned `Confetti Blast` so its glow bubbles stay centered around the burst instead of drifting down into a clipped bottom row in the BeatBox stage.
- Increased the `Confetti Blast` center burst size so the core reads larger in the BeatBox stage.
- Simplified `Lumenade` into a sparser glow field and removed the added bottom bars so it reads closer to the original visualizer.
- Brightened `Rainbow Waveform` and increased its beam and waveform responsiveness so the BeatBox port feels closer to the original source look.
