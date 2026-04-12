# BeatBox

<p align="center">
  <img src="https://res.cloudinary.com/dlbyddfav/image/upload/v1775985944/logo_yrelua.png" alt="BeatBox logo" width="250">
</p>

BeatBox turns the VS Code sidebar into a local music player with a gallery of reactive audio visualizers. It is built for focus sessions, coding playlists, and quick soundtrack control without leaving the editor.

BeatBox ships as a Pink Pixel extension with a visualizer-first interface, local-file playback, queue controls, and a curated bundled roster of animated canvas and WebGL scenes, including the new `Solar Flare` visualizer.

## Why Install BeatBox

- Play local audio inside VS Code without switching to another app
- Keep the visualizer stage front and center while controls stay compact
- Build playlists or add one track at a time from the sidebar
- Switch between twenty-two bundled visualizers without breaking playback
- Recover gracefully if the VS Code webview is recreated during a session

## Features

- Dedicated BeatBox activity bar view plus an Explorer sidebar view
- Local audio playback with playlist queue management
- `Add Track` supports multi-select bulk append, while `Create Playlist` replaces the queue with a fresh multi-track selection
- Drag-and-drop playlist reordering with auto-scroll in longer queues
- Delete mode for quick queue cleanup
- Compact stage transport with play, pause, previous, next, volume, shuffle, repeat, and seek scrubbing
- Session restore backed by VS Code webview state plus IndexedDB-cached imported files
- Renderer fallback handling so one broken visualizer does not blank the whole stage
- Fixed-scene visualizer scaling for cleaner behavior in narrow or short sidebars

## Screenshots

<table>
  <tr>
    <td align="center">
      <img src="https://res.cloudinary.com/dlbyddfav/image/upload/v1775985548/metallic_candy_bfeitz.png" alt="BeatBox with Metallic Candy visualizer" width="100%">
      <br>
      <sub><strong>Metallic Candy</strong></sub>
    </td>
    <td align="center">
      <img src="https://res.cloudinary.com/dlbyddfav/image/upload/v1775985548/pixel_heartbeat_x7xwad.png" alt="BeatBox with Pixel Heartbeat visualizer" width="100%">
      <br>
      <sub><strong>Pixel Heartbeat</strong></sub>
    </td>
  </tr>
  <tr>
    <td align="center">
      <img src="https://res.cloudinary.com/dlbyddfav/image/upload/v1775985548/rainbow_waveform_rlswnr.png" alt="BeatBox with Rainbow Waveform visualizer" width="100%">
      <br>
      <sub><strong>Rainbow Waveform</strong></sub>
    </td>
    <td align="center">
      <img src="https://res.cloudinary.com/dlbyddfav/image/upload/v1775985548/radial_void_kai8aa.png" alt="BeatBox with Radial Void visualizer" width="100%">
      <br>
      <sub><strong>Radial Void</strong></sub>
    </td>
  </tr>
  <tr>
    <td align="center">
      <img src="https://res.cloudinary.com/dlbyddfav/image/upload/v1775985548/sonic_candy_yinueq.png" alt="BeatBox with Sonic Candy visualizer" width="100%">
      <br>
      <sub><strong>Sonic Candy</strong></sub>
    </td>
    <td align="center">
      <img src="https://res.cloudinary.com/dlbyddfav/image/upload/v1775985548/synthwave_dafmux.png" alt="BeatBox with Synthwave visualizer" width="100%">
      <br>
      <sub><strong>Synthwave</strong></sub>
    </td>
  </tr>
  <tr>
    <td align="center">
      <img src="https://res.cloudinary.com/dlbyddfav/image/upload/v1775985548/playlist_pbjnju.png" alt="BeatBox playlist overlay" width="100%">
      <br>
      <sub><strong>Playlist Overlay</strong></sub>
    </td>
    <td align="center">
      <img src="https://res.cloudinary.com/dlbyddfav/image/upload/v1775985548/settings_rtskwd.png" alt="BeatBox settings panel" width="100%">
      <br>
      <sub><strong>Settings Panel</strong></sub>
    </td>
  </tr>
</table>

## Bundled Visualizers

BeatBox currently ships with twenty-two visualizers:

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
- `Solar Flare`
- `Sonic Candy`
- `Starfield`
- `Synth Board`
- `Synthwave`
- `Unicorn Magic`

`Solar Flare` adds a dramatic starfield-and-corona scene with long reactive rays, heat-wave rings, and a pulsing sun core that expands with the music.

Archived experiments like `Sonic Sphere` and `Swirling Binary` remain intentionally out of the shipped picker for now.

## Using BeatBox

1. Open BeatBox from the activity bar or the Explorer sidebar.
2. Choose `Add Track` to append one or many songs, or `Create Playlist` for a fresh multi-song queue.
3. Open `Settings` to change the active visualizer.
4. Use the stage transport to play, pause, seek, shuffle, repeat, and adjust volume.
5. Open the playlist overlay to reorder or remove tracks.

## Privacy

BeatBox is a local-first extension:

- Audio playback is based on files you choose from your machine
- BeatBox does not provide streaming integrations
- Imported files can be cached locally in the webview for session recovery
- No remote audio service is required for normal playback or visualization

## Requirements

- VS Code `1.85.0` or newer
- Local audio files such as common music formats supported by the embedded webview audio element

## Pink Pixel

- Website: [pinkpixel.dev](https://pinkpixel.dev)
- GitHub: [github.com/pinkpixel-dev](https://github.com/pinkpixel-dev)
- Support: [support@pinkpixel.dev](mailto:support@pinkpixel.dev)
- Funding: [Buy Me a Coffee](https://www.buymeacoffee.com/pinkpixel) · [Ko-fi](https://ko-fi.com/sizzlebop)

Made with 💖 by Pink Pixel
