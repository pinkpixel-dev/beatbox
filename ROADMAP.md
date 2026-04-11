# Roadmap

## Phase 0

- [x] Scaffold the VS Code extension host and sidebar contribution points
- [x] Scaffold the React/Vite/Tailwind webview app
- [x] Define the visualizer module contract and registry
- [x] Port the first HTML visualizer into the runtime
- [x] Add workspace launch/tasks so `F5` can run the extension directly in VS Code
- [x] Add an Explorer sidebar section so BeatBox is visible immediately after install

## Phase 1

- [ ] Add host-to-webview messaging for saved preferences and command handling
- [ ] Persist the selected visualizer and queue metadata between sessions
- [ ] Move the current in-memory settings toggles into real extension-backed preferences
- [ ] Refine the visualizer-first shell until the empty state, overlays, and header icons feel final
- [ ] Tighten remaining playback edge cases around invalid media, queue mutations, and per-visualizer resize behavior
- [ ] Finish responsive behavior so narrow sidebars preserve visibility without clipping or hidden controls
- [ ] Verify first-load playback behavior across more webviews/VS Code builds and add fallback UX only if it is still needed

## Phase 2

- [ ] Audit every file in `visualizers/` and classify it by migration complexity
- [ ] Add a second and third canvas-first visualizer to validate the shared frame contract
- [ ] Introduce a migration parity checklist for each renderer

## Phase 3

- [ ] Port Three.js or WebGL-based visualizers using bundled dependencies
- [ ] Add graceful renderer fallback and error boundaries
- [ ] Benchmark repeated visualizer swaps and playback stress cases

## Phase 4

- [ ] Add automated smoke coverage for the webview bundle and extension activation
- [ ] Package and validate a `.vsix`
- [ ] Prepare Marketplace metadata and release assets
