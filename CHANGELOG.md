# Changelog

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
