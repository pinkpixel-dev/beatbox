# BeatBox

BeatBox is a VS Code sidebar extension by Pink Pixel that plays local audio files and renders a growing library of bundled visualizers inside a React-powered webview. This initial scaffold sets up the extension host, the webview build pipeline, a polished sidebar shell, playlist and transport basics, and the first normalized renderer based on `visualizers/pixel_party.html`.

The extension manifest is intentionally kept compatible with mainstream stable VS Code builds so the contributed Explorer view appears during normal `F5` testing.

## Current Scope

- VS Code activity bar container plus an Explorer sidebar section for BeatBox
- React + Vite + Tailwind v4 webview app bundled into the extension
- Top toolbar with file loading, visualizer switching, queue actions, and a settings panel
- Local audio queue with drag-and-drop and file-picker ingestion
- Web Audio analyser pipeline for shared frequency/time-domain frame data
- Visualizer contract plus the first migrated module: `Pixel Party`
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
- `npm run watch` watches extension TypeScript
- `npm run watch:webview` rebuilds the webview bundle on change
- `npm run watch:all` runs both watch tasks in parallel from the terminal

To run the extension in VS Code:

1. Open the repo in VS Code.
2. Run `npm install`.
3. Press `F5` and choose `Run BeatBox Extension` for a build-first launch.
4. If you want rebuilds while you edit, choose `Run BeatBox Extension With Watches` instead.
5. In the Extension Development Host, find BeatBox either:
   - in the Activity Bar as its own BeatBox icon, or
   - in the Explorer sidebar as a `BeatBox` section
6. Use the top toolbar to load audio, choose a visualizer, clear the queue, or open settings.
7. Test playback and playlist controls in the main stage and queue.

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
5. Use `Load Audio` and confirm imported files appear in the playlist.
6. Open `Settings` and verify autoplay, looping, and compact layout toggles respond.
7. Change the visualizer from the top toolbar and confirm the selector updates the stage.
8. Press `Play` and confirm the audio starts after user interaction.
9. Confirm the Pixel Party canvas animates and the progress indicator moves.
10. Press `Prev`, `Pause`, and `Next` to verify transport controls respond without errors.

## Design Direction

The first pass leans into Pink Pixel branding with a deep midnight base, pink-to-purple action surfaces, and a poster-like top section instead of generic card grids. The webview is intentionally built as an extension shell, not a standalone mini-site, so the visualizer stage stays dominant while controls remain quick to scan.

## Next Steps

- Port additional canvas-first visualizers into the shared module system
- Introduce message passing between the extension host and the webview for persisted preferences
- Add playlist persistence and visualizer selection restore
- Add tests and packaging polish for Marketplace distribution
