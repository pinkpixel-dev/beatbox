# **🎵 Project: Custom VS Code Visualizer Extension**

## **Name:** BeatBox

## Progress Snapshot

- Initial repo scaffold is now in place.
- The project currently has a working extension host, a bundled React webview, local audio queue basics, and the first migrated visualizer.
- The workspace now includes VS Code launch/tasks config so the extension can be opened with `F5`.
- BeatBox is now contributed both as its own activity bar destination and as an Explorer sidebar section for quick discovery.
- The manifest now targets stable VS Code versions so those contributions can appear during ordinary local testing.
- The sidebar shell now includes top-level controls for loading files, choosing the visualizer, clearing the queue, and opening playback settings.
- The UI direction is now explicitly visualizer-first: sparse empty state, icon-led controls, modal management panels, and as much stage space as possible.
- Current UI refinement work is focused on proportional visualizer scaling and overlay controls so the sidebar can get narrower without breaking the composition.
- First-run playback ergonomics are now part of the UI work too, including an explicit start button when the browser/webview requires user activation.
- The current implementation also constrains the canvas to an aspect-ratio fit box so vertical resizing should reduce the scene cleanly instead of pushing it out of view.
- The concept remains the same, but implementation has moved from idea-only to an initial runnable foundation.

## **Vision**

A sleek, modern VS Code sidebar extension that plays local audio files and renders a library of custom canvas visualizers. The UI will be elegant and minimalist to let the math shine, accented with subtle aesthetic touches (bubbly highlights, soft neon hover states, and maybe some cute icons).

## **Tech Stack**

* **Extension Host:** Node.js, TypeScript, VS Code Extension API.
* **Webview Frontend:** React, TypeScript, Vite (for lightning-fast building), Tailwind CSS (for styling).
* **Audio/Math:** Web Audio API (AudioContext, AnalyserNode), HTML5 Canvas API.

---

## **Phase 1: Extension Scaffolding & Webview Magic**

This is the boring administrative shit to get VS Code to let us play inside the sidebar.

1. **Generate the Extension:** Use yo code to scaffold a blank TypeScript extension.
2. **Register the View:** In package.json, contribute a new views container for the Activity Bar (the sidebar).
3. **Build the Webview Provider:** Create a class that implements vscode.WebviewViewProvider. This tells VS Code what to render when your sidebar tab is clicked.
4. **Nail the CSP:** Configure the Webview's Content Security Policy meta tags. **Crucial:** You must explicitly allow media playback and local scripts, or VS Code will block your audio and canvas rendering dead in its tracks.
5. **Retain Context:** Set retainContextWhenHidden: true on the Webview. If you don't do this, your music will instantly die the second you click over to the Explorer tab.

## **Phase 2: The Vite + React Frontend**

Build the actual UI that gets injected into the Webview.

1. **Vite Setup:** Spin up a new React/TS app inside a webview-ui folder in your extension directory.
2. **Tailwind Configuration:** Hook up Tailwind for easy, modern styling. Keep the base dark and clean so the visualizers pop.
3. **The Drag & Drop Zone:** Create a React component that wraps the UI. Use onDragOver and onDrop events to capture local .mp3 or .wav files dropped into the sidebar.
4. **UI Layout:** * **Top:** A sleek, bubbly dropdown to select the active visualizer.
   * **Middle:** The <canvas> container.
   * **Bottom:** The transport controls (Play, Pause, Skip) and the scrollable playlist queue.

## **Phase 3: The Audio Engine & Playlist Logic**

Wiring up the brains so we can actually bump the focus playlist.

1. **State Management:** Create a global state (or a simple React Context) to hold:
   * playlist: An array of file objects.
   * currentIndex: Tracks which song is currently bumping.
   * isPlaying: Boolean for the play/pause state.
2. **The Audio Context Hook:** Create a custom hook (useAudioAnalyzer) that initializes the AudioContext and creates an AnalyserNode.
3. **URL Conversion:** When a file is added to the queue, use URL.createObjectURL(file) to make it playable by an HTML <audio> tag.
4. **Auto-Play Next:** Add an onEnded listener to your audio element. When it fires, increment currentIndex by 1 to play the next banger in the queue.
5. **Memory Cleanup:** Write a cleanup function that runs URL.revokeObjectURL() when a track is deleted from the queue so you don't leak memory.

## **Phase 4: Porting the Visualizers**

Taking raw HTML/JS masterpieces and injecting them into the React matrix.

1. **The Canvas Ref:** For each visualizer style, create a React component that returns a <canvas ref={canvasRef} />.
2. **The Draw Loop:** Inside a useEffect, set up your requestAnimationFrame loop.
3. **Connecting the Math:** Pass the AnalyserNode (from Phase 3) as a prop to your visualizer components. Use analyser.getByteFrequencyData() inside your draw loop to animate the canvas based on the current track.
4. **The Switcher:** Use conditional rendering based on the dropdown state to mount/unmount different visualizer components instantly.

---

### **⚠️ Checklist**

* **Webview URIs:** VS Code won't let us just link to localhost for the React app. We have to configure Vite to build into a single directory, and then map those compiled .js and .css files using webview.asWebviewUri() in the extension host.
* **Audio Context Autoplay Rules:** Browsers hate auto-playing audio without user interaction. We need to ensure the user clicks a "Start" or "Play" button before initializing the AudioContext, otherwise the browser will mute it to protect the user from jump scares.
* **Performance:** Canvas animations running at 60fps while trying to compile heavy code can get spicy. Make sure to call cancelAnimationFrame in the return statement of useEffect so we don't accidentally spawn 10 concurrent render loops when swapping visualizers.

---
