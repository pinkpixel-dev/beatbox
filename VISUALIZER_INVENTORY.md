# Visualizer Inventory

## Migration Status

| Source file | Bucket | Status | Notes |
| --- | --- | --- | --- |
| `visualizers/pixel_party.html` | Canvas 2D | Scaffolded | Upload UI removed and renderer ported into `webview-ui/src/visualizers/pixelParty.ts`. |
| `visualizers/*.html` (remaining) | Mixed | Pending audit | Need classification into canvas-only, multi-canvas, and WebGL/Three.js groups. |

## Contract

Every migrated visualizer should implement the shared module API:

- `id`, `name`, and tags for registry discovery
- `create(canvas)` to instantiate the renderer
- `resize(width, height, dpr)` for responsive sizing
- `render(frame)` using shared analyser buffers
- `dispose()` for cleanup when the visualizer is swapped out

## Cleanup Rules

- Remove upload buttons, play controls, and standalone HUD text from source files
- Remove source-owned audio graph setup in favor of BeatBox's shared analyser pipeline
- Bundle dependencies locally instead of relying on CDN imports
- Preserve the visual identity and animation feel while restructuring code into reusable modules
