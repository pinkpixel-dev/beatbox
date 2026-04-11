import { useEffect, useMemo, useRef, useState } from 'react';
import { VisualizerCanvas } from './components/VisualizerCanvas';
import type { PlaylistTrack } from './types';
import { visualizers } from './visualizers';

const VISUALIZER_DESCRIPTION =
  'A shared renderer slot for the BeatBox migration pipeline, starting with Pixel Party.';

export function App() {
  const [playlist, setPlaylist] = useState<PlaylistTrack[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedVisualizerId, setSelectedVisualizerId] = useState(visualizers[0]?.id ?? '');
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isAudioReady, setIsAudioReady] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [autoplayOnAdd, setAutoplayOnAdd] = useState(true);
  const [loopPlaylist, setLoopPlaylist] = useState(true);
  const [compactHero, setCompactHero] = useState(true);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const playlistRef = useRef<PlaylistTrack[]>([]);
  const isPlayingRef = useRef(false);

  const activeTrack = playlist[currentIndex] ?? null;
  const selectedVisualizer =
    visualizers.find((entry) => entry.id === selectedVisualizerId) ?? visualizers[0];
  const playlistSummary = useMemo(
    () => `${playlist.length} track${playlist.length === 1 ? '' : 's'} queued`,
    [playlist.length]
  );

  useEffect(() => {
    playlistRef.current = playlist;
  }, [playlist]);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) {
      return;
    }

    const handleTimeUpdate = () => {
      if (!audio.duration || Number.isNaN(audio.duration)) {
        setProgress(0);
        return;
      }

      setProgress(audio.currentTime / audio.duration);
    };

    const handleEnded = () => {
      setProgress(0);
      const trackCount = playlistRef.current.length;

      if (trackCount === 0) {
        setIsPlaying(false);
        return;
      }

      setCurrentIndex((index) => {
        const nextIndex = index + 1;

        if (nextIndex < trackCount) {
          return nextIndex;
        }

        if (loopPlaylist) {
          return 0;
        }

        setIsPlaying(false);
        return index;
      });
    };

    const handlePause = () => {
      setIsPlaying(false);
    };

    const handlePlay = () => {
      setIsPlaying(true);
    };

    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('play', handlePlay);

    return () => {
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('play', handlePlay);
    };
  }, [loopPlaylist]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !activeTrack) {
      return;
    }

    audio.src = activeTrack.objectUrl;
    audio.load();
    setProgress(0);

    if (isPlayingRef.current) {
      void playCurrentTrack();
    }
  }, [activeTrack?.id]);

  useEffect(() => {
    if (!isPlaying || !activeTrack) {
      return;
    }

    const audio = audioRef.current;
    if (!audio || !audio.paused) {
      return;
    }

    void playCurrentTrack();
  }, [isPlaying, activeTrack?.id]);

  useEffect(() => {
    return () => {
      for (const track of playlistRef.current) {
        URL.revokeObjectURL(track.objectUrl);
      }

      audioContextRef.current?.close().catch(() => undefined);
    };
  }, []);

  const ensureAudioGraph = async () => {
    const audio = audioRef.current;
    if (!audio) {
      throw new Error('BeatBox audio element is unavailable.');
    }

    if (!audioContextRef.current) {
      const audioContext = new AudioContext();
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.82;
      const mediaSource = audioContext.createMediaElementSource(audio);
      mediaSource.connect(analyser);
      analyser.connect(audioContext.destination);

      audioContextRef.current = audioContext;
      analyserRef.current = analyser;
    }

    if (audioContextRef.current.state === 'suspended') {
      await audioContextRef.current.resume();
    }

    setIsAudioReady(true);
    return audio;
  };

  const playCurrentTrack = async () => {
    if (!activeTrack) {
      setErrorMessage('Load some MP3, WAV, M4A, or OGG files to start a playlist.');
      return;
    }

    try {
      setErrorMessage(null);
      const audio = await ensureAudioGraph();
      await audio.play();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'BeatBox could not start playback in the webview.'
      );
    }
  };

  const pausePlayback = () => {
    audioRef.current?.pause();
    setIsPlaying(false);
  };

  const skipTrack = () => {
    if (playlist.length === 0) {
      return;
    }

    setCurrentIndex((index) => {
      if (index + 1 < playlist.length) {
        return index + 1;
      }

      return loopPlaylist ? 0 : index;
    });
  };

  const previousTrack = () => {
    if (playlist.length === 0) {
      return;
    }

    setCurrentIndex((index) => {
      if (index > 0) {
        return index - 1;
      }

      return loopPlaylist ? playlist.length - 1 : index;
    });
  };

  const handleFiles = (files: FileList | File[]) => {
    const supportedFiles = Array.from(files).filter((file) => file.type.startsWith('audio/'));
    const hadExistingPlaylist = playlistRef.current.length > 0;

    if (supportedFiles.length === 0) {
      setErrorMessage('BeatBox only accepts audio files right now.');
      return;
    }

    const nextTracks = supportedFiles.map((file) => ({
      id: `${file.name}-${file.size}-${crypto.randomUUID()}`,
      file,
      name: file.name,
      sizeLabel: formatBytes(file.size),
      objectUrl: URL.createObjectURL(file)
    }));

    setPlaylist((current) => {
      const shouldStartAtFirstNewTrack = current.length === 0;
      const nextPlaylist = [...current, ...nextTracks];

      if (shouldStartAtFirstNewTrack) {
        setCurrentIndex(0);
      }

      return nextPlaylist;
    });

    if (!hadExistingPlaylist && autoplayOnAdd) {
      setIsPlaying(true);
    }

    setErrorMessage(null);
  };

  const clearPlaylist = () => {
    pausePlayback();

    setPlaylist((current) => {
      for (const track of current) {
        URL.revokeObjectURL(track.objectUrl);
      }
      return [];
    });

    setCurrentIndex(0);
    setProgress(0);
    setErrorMessage(null);

    if (audioRef.current) {
      audioRef.current.removeAttribute('src');
      audioRef.current.load();
    }
  };

  const removeTrack = (trackId: string) => {
    setPlaylist((current) => {
      const track = current.find((entry) => entry.id === trackId);
      const removedIndex = current.findIndex((entry) => entry.id === trackId);

      if (track) {
        URL.revokeObjectURL(track.objectUrl);
      }

      const nextPlaylist = current.filter((entry) => entry.id !== trackId);

      if (nextPlaylist.length === 0) {
        pausePlayback();
        setCurrentIndex(0);
        return [];
      }

      if (removedIndex >= 0 && removedIndex < currentIndex) {
        setCurrentIndex((index) => Math.max(0, index - 1));
      } else if (currentIndex >= nextPlaylist.length) {
        setCurrentIndex(nextPlaylist.length - 1);
      }

      return nextPlaylist;
    });
  };

  const toolbarState = isPlaying ? 'Playing' : activeTrack ? 'Ready' : 'Idle';

  return (
    <main className="beatbox-shell">
      <audio ref={audioRef} preload="metadata" />
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*"
        multiple
        className="beatbox-hidden-input"
        onChange={(event) => {
          if (event.target.files) {
            handleFiles(event.target.files);
          }
          event.currentTarget.value = '';
        }}
      />

      <section
        className="beatbox-toolbar"
        onDragOver={(event) => {
          event.preventDefault();
        }}
        onDrop={(event) => {
          event.preventDefault();
          handleFiles(event.dataTransfer.files);
        }}
      >
        <div className="beatbox-toolbar-copy">
          <p className="beatbox-kicker">Pink Pixel Sidebar Visualizer</p>
          <h1>BeatBox</h1>
          <p className="beatbox-toolbar-summary">
            Load files, build a quick playlist, and swap visualizers without leaving the sidebar.
          </p>
        </div>

        <div className="beatbox-toolbar-actions">
          <button type="button" className="beatbox-primary" onClick={() => fileInputRef.current?.click()}>
            Load Audio
          </button>
          <button type="button" onClick={clearPlaylist} disabled={playlist.length === 0}>
            Clear
          </button>
          <label className="beatbox-toolbar-select">
            <span className="beatbox-section-label">Visualizer</span>
            <select
              value={selectedVisualizer.id}
              onChange={(event) => setSelectedVisualizerId(event.target.value)}
            >
              {visualizers.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
                </option>
              ))}
            </select>
          </label>
          <button type="button" onClick={() => setIsSettingsOpen((value) => !value)}>
            {isSettingsOpen ? 'Close Settings' : 'Settings'}
          </button>
        </div>
      </section>

      {isSettingsOpen ? (
        <section className="beatbox-settings-panel">
          <div className="beatbox-settings-header">
            <div>
              <span className="beatbox-section-label">Playback Settings</span>
              <h2>Quick preferences</h2>
            </div>
            <p>These stay in-memory for now while we wire persistent extension settings.</p>
          </div>
          <div className="beatbox-toggle-grid">
            <label className="beatbox-toggle-card">
              <input
                type="checkbox"
                checked={autoplayOnAdd}
                onChange={(event) => setAutoplayOnAdd(event.target.checked)}
              />
              <div>
                <strong>Autoplay after loading files</strong>
                <span>Start the first added track as soon as you import audio.</span>
              </div>
            </label>
            <label className="beatbox-toggle-card">
              <input
                type="checkbox"
                checked={loopPlaylist}
                onChange={(event) => setLoopPlaylist(event.target.checked)}
              />
              <div>
                <strong>Loop playlist</strong>
                <span>Wrap around when the queue reaches the final track.</span>
              </div>
            </label>
            <label className="beatbox-toggle-card">
              <input
                type="checkbox"
                checked={compactHero}
                onChange={(event) => setCompactHero(event.target.checked)}
              />
              <div>
                <strong>Compact intro panel</strong>
                <span>Keep the status section lean so more of the stage fits in the sidebar.</span>
              </div>
            </label>
          </div>
        </section>
      ) : null}

      <section className={compactHero ? 'beatbox-hero beatbox-hero-compact' : 'beatbox-hero'}>
        <div className="beatbox-hero-copy">
          <span className="beatbox-chip">Active session</span>
          <h2>{selectedVisualizer.name}</h2>
          <p className="beatbox-summary">{VISUALIZER_DESCRIPTION}</p>
        </div>
        <div className="beatbox-status-grid">
          <div>
            <span>State</span>
            <strong>{toolbarState}</strong>
          </div>
          <div>
            <span>Engine</span>
            <strong>{isAudioReady ? 'Web Audio Ready' : 'Awaiting Start'}</strong>
          </div>
          <div>
            <span>Queue</span>
            <strong>{playlistSummary}</strong>
          </div>
        </div>
      </section>

      <section className="beatbox-stage-shell">
        <div className="beatbox-stage-header">
          <div>
            <span className="beatbox-section-label">Visualizer stage</span>
            <h2>{selectedVisualizer.name}</h2>
            <p>Drop files anywhere in BeatBox or use the top bar to build a playlist.</p>
          </div>
          <div className="beatbox-stage-meta">
            <span className="beatbox-section-label">Mode</span>
            <strong>{selectedVisualizer.tags.join(' · ')}</strong>
          </div>
        </div>
        <div className="beatbox-stage">
          <VisualizerCanvas
            visualizer={selectedVisualizer}
            analyser={analyserRef.current}
            isPlaying={isPlaying}
            progress={progress}
          />
          <div className="beatbox-stage-overlay">
            <div>
              <span className="beatbox-section-label">Now playing</span>
              <strong>{activeTrack?.name ?? 'No track selected'}</strong>
            </div>
            <div>
              <span className="beatbox-section-label">Progress</span>
              <strong>{Math.round(progress * 100)}%</strong>
            </div>
          </div>
        </div>
      </section>

      <section className="beatbox-controls">
        <button type="button" onClick={previousTrack} disabled={playlist.length === 0}>
          Prev
        </button>
        <button type="button" onClick={() => void playCurrentTrack()} className="beatbox-primary">
          Play
        </button>
        <button type="button" onClick={pausePlayback} disabled={!isPlaying}>
          Pause
        </button>
        <button type="button" onClick={skipTrack} disabled={playlist.length === 0}>
          Next
        </button>
      </section>

      <section className="beatbox-playlist">
        <div className="beatbox-playlist-header">
          <div>
            <span className="beatbox-section-label">Queue</span>
            <h2>Playlist</h2>
          </div>
          <p>{playlistSummary}</p>
        </div>

        {playlist.length === 0 ? (
          <div className="beatbox-empty-state">
            <strong>No audio files yet.</strong>
            <p>Use `Load Audio` at the top, or drag files directly onto the BeatBox sidebar.</p>
          </div>
        ) : (
          <ul className="beatbox-track-list">
            {playlist.map((track, index) => (
              <li
                key={track.id}
                className={index === currentIndex ? 'is-active beatbox-track' : 'beatbox-track'}
              >
                <button
                  type="button"
                  className="beatbox-track-main"
                  onClick={() => {
                    setCurrentIndex(index);
                  }}
                >
                  <span>{track.name}</span>
                  <small>{track.sizeLabel}</small>
                </button>
                <button
                  type="button"
                  className="beatbox-track-remove"
                  onClick={() => removeTrack(track.id)}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {errorMessage ? <p className="beatbox-error">{errorMessage}</p> : null}
    </main>
  );
}

function formatBytes(value: number): string {
  if (value < 1024 * 1024) {
    return `${(value / 1024).toFixed(1)} KB`;
  }

  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}
