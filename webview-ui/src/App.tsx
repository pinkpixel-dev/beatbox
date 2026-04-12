import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { VisualizerCanvas } from './components/VisualizerCanvas';
import type { PlaylistTrack } from './types';
import { visualizers } from './visualizers';

const AUDIO_FILE_EXTENSION_PATTERN =
  /\.(aac|aif|aiff|flac|m4a|mid|midi|mp3|mp4|oga|ogg|opus|wav|weba|webm)$/i;
const BEATBOX_DB_NAME = 'beatbox-webview';
const BEATBOX_DB_VERSION = 1;
const BEATBOX_TRACK_STORE = 'tracks';
type RepeatMode = 'off' | 'one' | 'all';

interface PersistedPlaylistTrack {
  id: string;
  name: string;
  sizeLabel: string;
}

interface PersistedBeatBoxState {
  playlist: PersistedPlaylistTrack[];
  currentIndex: number;
  selectedVisualizerId: string;
  autoplayOnAdd: boolean;
  repeatMode?: RepeatMode;
  loopPlaylist?: boolean;
  shuffleEnabled: boolean;
  volume: number;
  needsExplicitStart: boolean;
  isTransportCollapsed: boolean;
}

interface VsCodeApi<State> {
  getState: () => State | undefined;
  setState: (state: State) => State;
  postMessage: (message: unknown) => void;
}

declare global {
  interface Window {
    acquireVsCodeApi?: <State>() => VsCodeApi<State>;
  }
}

let cachedVsCodeApi: VsCodeApi<PersistedBeatBoxState> | null = null;

function getVsCodeApi(): VsCodeApi<PersistedBeatBoxState> | null {
  if (cachedVsCodeApi) {
    return cachedVsCodeApi;
  }

  if (typeof window.acquireVsCodeApi !== 'function') {
    return null;
  }

  cachedVsCodeApi = window.acquireVsCodeApi<PersistedBeatBoxState>();
  return cachedVsCodeApi;
}

async function openBeatBoxDatabase(): Promise<IDBDatabase> {
  return await new Promise((resolve, reject) => {
    const request = window.indexedDB.open(BEATBOX_DB_NAME, BEATBOX_DB_VERSION);

    request.onerror = () => {
      reject(request.error ?? new Error('BeatBox could not open its local media cache.'));
    };

    request.onupgradeneeded = () => {
      const database = request.result;

      if (!database.objectStoreNames.contains(BEATBOX_TRACK_STORE)) {
        database.createObjectStore(BEATBOX_TRACK_STORE);
      }
    };

    request.onsuccess = () => {
      resolve(request.result);
    };
  });
}

async function withTrackStore<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  const database = await openBeatBoxDatabase();

  return await new Promise((resolve, reject) => {
    const transaction = database.transaction(BEATBOX_TRACK_STORE, mode);
    const store = transaction.objectStore(BEATBOX_TRACK_STORE);
    const request = operation(store);

    request.onerror = () => {
      reject(request.error ?? new Error('BeatBox could not access its local media cache.'));
    };

    transaction.oncomplete = () => {
      database.close();
      resolve(request.result);
    };

    transaction.onerror = () => {
      database.close();
      reject(transaction.error ?? request.error ?? new Error('BeatBox media cache transaction failed.'));
    };

    transaction.onabort = () => {
      database.close();
      reject(transaction.error ?? new Error('BeatBox media cache transaction was aborted.'));
    };
  });
}

async function storeTrackFile(trackId: string, file: File): Promise<void> {
  await withTrackStore('readwrite', (store) => store.put(file, trackId));
}

async function readTrackFile(trackId: string): Promise<File | null> {
  const result = await withTrackStore<File | undefined>('readonly', (store) => store.get(trackId));
  return result ?? null;
}

async function deleteTrackFile(trackId: string): Promise<void> {
  await withTrackStore('readwrite', (store) => store.delete(trackId));
}

export function App() {
  const [playlist, setPlaylist] = useState<PlaylistTrack[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedVisualizerId, setSelectedVisualizerId] = useState(visualizers[0]?.id ?? '');
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isAudioReady, setIsAudioReady] = useState(false);
  const [needsExplicitStart, setNeedsExplicitStart] = useState(false);
  const [isPlaylistOpen, setIsPlaylistOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [deleteMode, setDeleteMode] = useState(false);
  const [isTransportCollapsed, setIsTransportCollapsed] = useState(false);
  const [isVisualizerMenuOpen, setIsVisualizerMenuOpen] = useState(false);
  const [isRepeatMenuOpen, setIsRepeatMenuOpen] = useState(false);
  const [autoplayOnAdd, setAutoplayOnAdd] = useState(true);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('all');
  const [shuffleEnabled, setShuffleEnabled] = useState(false);
  const [volume, setVolume] = useState(0.8);
  const [isHydrating, setIsHydrating] = useState(true);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const singleTrackInputRef = useRef<HTMLInputElement | null>(null);
  const playlistInputRef = useRef<HTMLInputElement | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const playlistRef = useRef<PlaylistTrack[]>([]);
  const playbackIntentRef = useRef(false);
  const dragTrackIdRef = useRef<string | null>(null);
  const playlistListRef = useRef<HTMLUListElement | null>(null);
  const shuffleHistoryRef = useRef<string[]>([]);
  const shufflePlayedRef = useRef<string[]>([]);
  const vscodeApiRef = useRef<VsCodeApi<PersistedBeatBoxState> | null>(null);
  const visualizerMenuRef = useRef<HTMLDivElement | null>(null);
  const repeatMenuRef = useRef<HTMLDivElement | null>(null);
  const [dragOverTrackId, setDragOverTrackId] = useState<string | null>(null);

  const activeTrack = playlist[currentIndex] ?? null;
  const selectedVisualizer =
    visualizers.find((entry) => entry.id === selectedVisualizerId) ?? visualizers[0];
  const hasTracks = playlist.length > 0;
  const showStartOverlay = hasTracks && needsExplicitStart && !isPlaying;
  const repeatPlaylistEnabled = repeatMode === 'all';
  const queueLabel = useMemo(
    () => `${playlist.length} track${playlist.length === 1 ? '' : 's'}`,
    [playlist.length]
  );

  useEffect(() => {
    playlistRef.current = playlist;
  }, [playlist]);

  useEffect(() => {
    if (!isVisualizerMenuOpen && !isRepeatMenuOpen) {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;

      if (visualizerMenuRef.current?.contains(target) || repeatMenuRef.current?.contains(target)) {
        return;
      }

      setIsVisualizerMenuOpen(false);
      setIsRepeatMenuOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsVisualizerMenuOpen(false);
        setIsRepeatMenuOpen(false);
      }
    };

    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isRepeatMenuOpen, isVisualizerMenuOpen]);

  useEffect(() => {
    if (!isSettingsOpen) {
      setIsVisualizerMenuOpen(false);
    }
  }, [isSettingsOpen]);

  useEffect(() => {
    if (isTransportCollapsed) {
      setIsRepeatMenuOpen(false);
    }
  }, [isTransportCollapsed]);

  useEffect(() => {
    const currentTrackId = activeTrack?.id;

    if (!shuffleEnabled) {
      shufflePlayedRef.current = [];
      return;
    }

    if (!currentTrackId) {
      shufflePlayedRef.current = [];
      return;
    }

    if (!shufflePlayedRef.current.includes(currentTrackId)) {
      shufflePlayedRef.current.push(currentTrackId);
    }
  }, [activeTrack?.id, shuffleEnabled]);

  useEffect(() => {
    vscodeApiRef.current = getVsCodeApi();

    let isCancelled = false;

    const restoreState = async () => {
      const savedState = vscodeApiRef.current?.getState();

      if (!savedState) {
        if (!isCancelled) {
          setIsHydrating(false);
        }
        return;
      }

      try {
        const restoredTracks: PlaylistTrack[] = [];

        for (const track of savedState.playlist) {
          const file = await readTrackFile(track.id);

          if (!file) {
            continue;
          }

          restoredTracks.push({
            id: track.id,
            file,
            name: track.name,
            sizeLabel: track.sizeLabel || formatBytes(file.size),
            objectUrl: URL.createObjectURL(file)
          });
        }

        if (isCancelled) {
          for (const track of restoredTracks) {
            URL.revokeObjectURL(track.objectUrl);
          }
          return;
        }

        setPlaylist(restoredTracks);
        setCurrentIndex(
          restoredTracks.length === 0
            ? 0
            : Math.min(Math.max(savedState.currentIndex ?? 0, 0), restoredTracks.length - 1)
        );
        setSelectedVisualizerId(savedState.selectedVisualizerId || visualizers[0]?.id || '');
        setAutoplayOnAdd(savedState.autoplayOnAdd ?? true);
        setRepeatMode(savedState.repeatMode ?? (savedState.loopPlaylist === false ? 'off' : 'all'));
        setShuffleEnabled(savedState.shuffleEnabled ?? false);
        setVolume(savedState.volume ?? 0.8);
        setNeedsExplicitStart(restoredTracks.length > 0 ? (savedState.needsExplicitStart ?? true) : false);
        setIsTransportCollapsed(savedState.isTransportCollapsed ?? false);
        setErrorMessage(null);
      } catch (error) {
        if (!isCancelled) {
          setErrorMessage(
            error instanceof Error
              ? error.message
              : 'BeatBox could not restore the previous webview session.'
          );
        }
      } finally {
        if (!isCancelled) {
          setIsHydrating(false);
        }
      }
    };

    void restoreState();

    return () => {
      isCancelled = true;
    };
  }, []);

  useEffect(() => {
    if (isHydrating) {
      return;
    }

    vscodeApiRef.current?.setState({
      playlist: playlist.map((track) => ({
        id: track.id,
        name: track.name,
        sizeLabel: track.sizeLabel
      })),
      currentIndex,
      selectedVisualizerId,
      autoplayOnAdd,
      repeatMode,
      shuffleEnabled,
      volume,
      needsExplicitStart,
      isTransportCollapsed
    });
  }, [
    autoplayOnAdd,
    currentIndex,
    isHydrating,
    isTransportCollapsed,
    needsExplicitStart,
    playlist,
    repeatMode,
    selectedVisualizerId,
    shuffleEnabled,
    volume
  ]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume;
    }
  }, [volume]);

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
        playbackIntentRef.current = false;
        setIsPlaying(false);
        return;
      }

      if (repeatMode === 'one') {
        playbackIntentRef.current = true;
        setNeedsExplicitStart(false);
        setErrorMessage(null);
        audio.currentTime = 0;
        const replayPromise = audio.play();
        if (replayPromise) {
          void replayPromise.catch((error) => {
            handlePlaybackError(error);
          });
        }
        return;
      }

      setCurrentIndex((index) => {
        if (shuffleEnabled) {
          if (trackCount === 1) {
            if (repeatPlaylistEnabled) {
              return 0;
            }

            playbackIntentRef.current = false;
            setIsPlaying(false);
            return index;
          }

          pushCurrentTrackToShuffleHistory(index);
          const nextIndex = pickNextShuffledTrackIndex(index, repeatPlaylistEnabled);

          if (nextIndex !== null) {
            return nextIndex;
          }

          playbackIntentRef.current = false;
          setIsPlaying(false);
          return index;
        }

        const nextIndex = index + 1;

        if (nextIndex < trackCount) {
          return nextIndex;
        }

        if (repeatPlaylistEnabled) {
          return 0;
        }

        playbackIntentRef.current = false;
        setIsPlaying(false);
        return index;
      });
    };

    const handlePause = () => {
      setIsPlaying(false);
    };

    const handlePlay = () => {
      setIsPlaying(true);
      setNeedsExplicitStart(false);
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
  }, [repeatMode, repeatPlaylistEnabled, shuffleEnabled]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !activeTrack) {
      return;
    }

    if (audio.src !== activeTrack.objectUrl) {
      audio.src = activeTrack.objectUrl;
      audio.load();
      setProgress(0);
      setIsAudioReady(false);
    }

    if (playbackIntentRef.current) {
      void playSpecificTrack(activeTrack).catch((error) => {
        handlePlaybackError(error);
      });
    }
  }, [activeTrack?.id]);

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

  const handlePlaybackError = (error: unknown) => {
    playbackIntentRef.current = false;
    setIsPlaying(false);
    setNeedsExplicitStart(Boolean(activeTrack));
    setErrorMessage(
      error instanceof Error ? error.message : 'BeatBox could not start playback in the webview.'
    );
  };

  const waitForPlayableAudio = async (audio: HTMLAudioElement) => {
    if (audio.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
      return;
    }

    await new Promise<void>((resolve, reject) => {
      const onReady = () => {
        cleanup();
        resolve();
      };
      const onError = () => {
        cleanup();
        reject(new Error('BeatBox could not read the selected audio file.'));
      };
      const cleanup = () => {
        audio.removeEventListener('loadedmetadata', onReady);
        audio.removeEventListener('canplay', onReady);
        audio.removeEventListener('loadeddata', onReady);
        audio.removeEventListener('error', onError);
      };

      audio.addEventListener('loadedmetadata', onReady, { once: true });
      audio.addEventListener('canplay', onReady, { once: true });
      audio.addEventListener('loadeddata', onReady, { once: true });
      audio.addEventListener('error', onError, { once: true });
      audio.load();
    });
  };

  const playSpecificTrack = async (track: PlaylistTrack) => {
    const audio = audioRef.current;
    if (!audio) {
      throw new Error('BeatBox audio element is unavailable.');
    }

    if (audio.src !== track.objectUrl) {
      audio.pause();
      audio.src = track.objectUrl;
      setProgress(0);
      setIsAudioReady(false);
    }

    audio.muted = false;
    audio.volume = volume;
    setErrorMessage(null);

    const playableAudio = await ensureAudioGraph();
    await waitForPlayableAudio(playableAudio);
    const playPromise = playableAudio.play();
    if (playPromise) {
      await playPromise;
    }
  };

  const playCurrentTrack = async () => {
    if (!activeTrack) {
      playbackIntentRef.current = false;
      setErrorMessage('Load audio to start BeatBox.');
      return;
    }

    playbackIntentRef.current = true;
    setNeedsExplicitStart(false);

    try {
      await playSpecificTrack(activeTrack);
    } catch (error) {
      handlePlaybackError(error);
    }
  };

  const pausePlayback = () => {
    playbackIntentRef.current = false;
    audioRef.current?.pause();
    setIsPlaying(false);
  };

  const togglePlayback = () => {
    if (isPlaying) {
      pausePlayback();
      return;
    }

    void playCurrentTrack();
  };

  const pushCurrentTrackToShuffleHistory = (index: number) => {
    const trackId = playlistRef.current[index]?.id;

    if (!trackId) {
      return;
    }

    const history = shuffleHistoryRef.current;

    if (history[history.length - 1] === trackId) {
      return;
    }

    history.push(trackId);
  };

  const pickNextShuffledTrackIndex = (currentIndexValue: number, allowCycleRestart: boolean): number | null => {
    const currentTrackId = playlistRef.current[currentIndexValue]?.id;
    const otherTracks = playlistRef.current.filter((_, index) => index !== currentIndexValue);

    if (otherTracks.length === 0) {
      return null;
    }

    const playedSet = new Set(shufflePlayedRef.current);
    let candidates = otherTracks.filter((track) => !playedSet.has(track.id));

    if (candidates.length === 0 && allowCycleRestart) {
      shufflePlayedRef.current = currentTrackId ? [currentTrackId] : [];
      const refreshedPlayedSet = new Set(shufflePlayedRef.current);
      candidates = otherTracks.filter((track) => !refreshedPlayedSet.has(track.id));
    }

    if (candidates.length === 0) {
      return null;
    }

    const nextTrack = candidates[Math.floor(Math.random() * candidates.length)];

    if (!shufflePlayedRef.current.includes(nextTrack.id)) {
      shufflePlayedRef.current.push(nextTrack.id);
    }

    return playlistRef.current.findIndex((track) => track.id === nextTrack.id);
  };

  const updateShuffleEnabled = (enabled: boolean) => {
    shuffleHistoryRef.current = [];
    shufflePlayedRef.current = enabled && activeTrack?.id ? [activeTrack.id] : [];
    setShuffleEnabled(enabled);
  };

  const updateRepeatMode = (mode: RepeatMode) => {
    setRepeatMode(mode);
    setIsRepeatMenuOpen(false);
  };

  const seekToProgress = (nextProgress: number) => {
    const audio = audioRef.current;

    if (!audio || !Number.isFinite(audio.duration) || audio.duration <= 0) {
      return;
    }

    const clampedProgress = Math.min(1, Math.max(0, nextProgress));
    audio.currentTime = clampedProgress * audio.duration;
    setProgress(clampedProgress);
  };

  const skipTrack = () => {
    if (!hasTracks) {
      return;
    }

    setCurrentIndex((index) => {
      if (shuffleEnabled) {
        if (playlist.length === 1) {
          return repeatPlaylistEnabled ? 0 : index;
        }

        pushCurrentTrackToShuffleHistory(index);
        const nextIndex = pickNextShuffledTrackIndex(index, repeatPlaylistEnabled);
        return nextIndex ?? index;
      }

      if (index + 1 < playlist.length) {
        return index + 1;
      }

      return repeatPlaylistEnabled ? 0 : index;
    });
  };

  const previousTrack = () => {
    if (!hasTracks) {
      return;
    }

    if (shuffleEnabled) {
      setCurrentIndex((index) => {
        const history = shuffleHistoryRef.current;

        while (history.length > 0) {
          const previousTrackId = history.pop();
          const previousIndex = playlistRef.current.findIndex((track) => track.id === previousTrackId);

          if (previousIndex >= 0) {
            return previousIndex;
          }
        }

        return index;
      });
      return;
    }

    setCurrentIndex((index) => {
      if (index > 0) {
        return index - 1;
      }

      return repeatPlaylistEnabled ? playlist.length - 1 : index;
    });
  };

  const handleFiles = async (
    files: FileList | File[],
    options?: {
      replace?: boolean;
    }
  ) => {
    const receivedFiles = Array.from(files);

    if (receivedFiles.length === 0) {
      return;
    }

    const supportedFiles = receivedFiles.filter(
      (file) => file.type.startsWith('audio/') || AUDIO_FILE_EXTENSION_PATTERN.test(file.name)
    );
    const shouldReplacePlaylist = options?.replace ?? false;
    const hadExistingPlaylist = !shouldReplacePlaylist && playlistRef.current.length > 0;

    if (supportedFiles.length === 0) {
      setErrorMessage('BeatBox only accepts audio files right now.');
      return;
    }

    const nextTracks = await Promise.all(
      supportedFiles.map(async (file) => {
        const trackId = `${file.name}-${file.size}-${crypto.randomUUID()}`;
        await storeTrackFile(trackId, file);

        return {
          id: trackId,
          file,
          name: file.name,
          sizeLabel: formatBytes(file.size),
          objectUrl: URL.createObjectURL(file)
        };
      })
    );

    if (shouldReplacePlaylist) {
      pausePlayback();
      shuffleHistoryRef.current = [];
      shufflePlayedRef.current = [];
      setDeleteMode(false);
      setIsPlaylistOpen(false);
      setCurrentIndex(0);
      setProgress(0);
      setIsAudioReady(false);
      setNeedsExplicitStart(!autoplayOnAdd);
      setPlaylist((current) => {
        for (const track of current) {
          URL.revokeObjectURL(track.objectUrl);
          void deleteTrackFile(track.id);
        }

        return nextTracks;
      });
    } else {
      setPlaylist((current) => {
        const nextPlaylist = [...current, ...nextTracks];
        if (current.length === 0) {
          setCurrentIndex(0);
        }
        return nextPlaylist;
      });
    }

    if ((shouldReplacePlaylist || !hadExistingPlaylist) && autoplayOnAdd) {
      playbackIntentRef.current = true;
      setNeedsExplicitStart(false);
    } else if (shouldReplacePlaylist || !hadExistingPlaylist) {
      playbackIntentRef.current = false;
      setNeedsExplicitStart(true);
    }

    setErrorMessage(null);
  };

  const removeTrack = (trackId: string) => {
    setPlaylist((current) => {
      const track = current.find((entry) => entry.id === trackId);
      const removedIndex = current.findIndex((entry) => entry.id === trackId);

      if (track) {
        URL.revokeObjectURL(track.objectUrl);
        void deleteTrackFile(track.id);
      }

      const nextPlaylist = current.filter((entry) => entry.id !== trackId);

      if (nextPlaylist.length === 0) {
        pausePlayback();
        setCurrentIndex(0);
        setIsPlaylistOpen(false);
        setNeedsExplicitStart(false);
        setIsAudioReady(false);
      return [];
    }

      shuffleHistoryRef.current = shuffleHistoryRef.current.filter((id) => id !== trackId);
      shufflePlayedRef.current = shufflePlayedRef.current.filter((id) => id !== trackId);

      if (removedIndex === currentIndex) {
        if (currentIndex >= nextPlaylist.length) {
          setCurrentIndex(nextPlaylist.length - 1);
        }
      } else if (removedIndex >= 0 && removedIndex < currentIndex) {
        setCurrentIndex((index) => Math.max(0, index - 1));
      }

      return nextPlaylist;
    });
  };

  const moveTrack = (sourceId: string, targetId: string) => {
    if (sourceId === targetId) {
      return;
    }

    setPlaylist((current) => {
      const sourceIndex = current.findIndex((track) => track.id === sourceId);
      const targetIndex = current.findIndex((track) => track.id === targetId);

      if (sourceIndex < 0 || targetIndex < 0) {
        return current;
      }

      const nextPlaylist = [...current];
      const [movedTrack] = nextPlaylist.splice(sourceIndex, 1);
      nextPlaylist.splice(targetIndex, 0, movedTrack);

      if (currentIndex === sourceIndex) {
        setCurrentIndex(targetIndex);
      } else if (sourceIndex < currentIndex && targetIndex >= currentIndex) {
        setCurrentIndex((index) => index - 1);
      } else if (sourceIndex > currentIndex && targetIndex <= currentIndex) {
        setCurrentIndex((index) => index + 1);
      }

      return nextPlaylist;
    });
  };

  const clearPlaylistDragState = () => {
    dragTrackIdRef.current = null;
    setDragOverTrackId(null);
  };

  const autoScrollPlaylistList = (clientY: number) => {
    const list = playlistListRef.current;

    if (!list) {
      return;
    }

    const bounds = list.getBoundingClientRect();
    const edgeThreshold = 56;
    const scrollStep = 18;

    if (clientY < bounds.top + edgeThreshold) {
      list.scrollBy({ top: -scrollStep });
      return;
    }

    if (clientY > bounds.bottom - edgeThreshold) {
      list.scrollBy({ top: scrollStep });
    }
  };

  const openPlaylist = () => {
    setIsPlaylistOpen(true);
    setIsSettingsOpen(false);
  };

  const closePlaylist = () => {
    setIsPlaylistOpen(false);
    setDeleteMode(false);
    clearPlaylistDragState();
  };

  const openAddTrackPicker = () => {
    singleTrackInputRef.current?.click();
  };

  const openPlaylistPicker = () => {
    playlistInputRef.current?.click();
  };

  const openSettings = () => {
    setIsSettingsOpen(true);
    setIsPlaylistOpen(false);
    setDeleteMode(false);
  };

  const repeatModeLabel = getRepeatModeLabel(repeatMode);

  return (
    <main className="beatbox-shell">
      <audio ref={audioRef} preload="metadata" />
      <input
        ref={singleTrackInputRef}
        type="file"
        accept="audio/*"
        multiple
        className="beatbox-hidden-input"
        onChange={(event) => {
          if (event.target.files) {
            void handleFiles(event.target.files);
          }
          event.currentTarget.value = '';
        }}
      />
      <input
        ref={playlistInputRef}
        type="file"
        accept="audio/*"
        multiple
        className="beatbox-hidden-input"
        onChange={(event) => {
          if (event.target.files) {
            void handleFiles(event.target.files, { replace: true });
          }
          event.currentTarget.value = '';
        }}
      />

      <header className="beatbox-header">
        <div className="beatbox-header-title">
          <span>BeatBox</span>
          {hasTracks ? <small>{queueLabel}</small> : null}
        </div>
        <div className="beatbox-header-actions">
          <IconButton
            label="Create playlist"
            title="Create playlist"
            onClick={openPlaylistPicker}
            icon={<NewPlaylistIcon />}
          />
          <IconButton
            label="Add track"
            title="Add track"
            onClick={openAddTrackPicker}
            icon={<PlusIcon />}
          />
          <IconButton
            label="Delete mode"
            title={deleteMode ? 'Exit delete mode' : 'Delete tracks'}
            onClick={() => {
              setDeleteMode((value) => !value);
              setIsPlaylistOpen(true);
              setIsSettingsOpen(false);
            }}
            isActive={deleteMode}
            disabled={!hasTracks}
            icon={<TrashIcon />}
          />
          <IconButton
            label="Playlist"
            title="Open playlist"
            onClick={openPlaylist}
            isActive={isPlaylistOpen}
            disabled={!hasTracks}
            icon={<PlaylistIcon />}
          />
          <IconButton
            label="Settings"
            title="Open settings"
            onClick={openSettings}
            isActive={isSettingsOpen}
            icon={<GearIcon />}
          />
        </div>
      </header>

      <section
        className={hasTracks ? 'beatbox-stage-view is-loaded' : 'beatbox-stage-view is-empty'}
        onDragOver={(event) => {
          event.preventDefault();
        }}
        onDrop={(event) => {
          event.preventDefault();
          void handleFiles(event.dataTransfer.files);
        }}
      >
        {isHydrating ? (
          <div className="beatbox-empty-state">
            <span>Restoring BeatBox...</span>
          </div>
        ) : !hasTracks ? (
          <div className="beatbox-empty-state">
            <button type="button" className="beatbox-empty-button beatbox-primary" onClick={openAddTrackPicker}>
              Add Track
            </button>
            <button type="button" className="beatbox-empty-button" onClick={openPlaylistPicker}>
              Create Playlist
            </button>
            <button type="button" className="beatbox-empty-button" onClick={openSettings}>
              Settings
            </button>
          </div>
        ) : (
          <>
            <div className="beatbox-stage-header">
              <div className="beatbox-track-chip">{activeTrack?.name ?? 'No track selected'}</div>
              <div className="beatbox-stage-header-right">
                <span>{selectedVisualizer.name}</span>
                <span>{Math.round(progress * 100)}%</span>
              </div>
            </div>

            <VisualizerCanvas
              visualizer={selectedVisualizer}
              analyser={analyserRef.current}
              isPlaying={isPlaying}
              progress={progress}
            />

            {showStartOverlay ? (
              <div className="beatbox-start-overlay">
                <button type="button" className="beatbox-start-button beatbox-primary" onClick={() => void playCurrentTrack()}>
                  Start Playing
                </button>
              </div>
            ) : null}

            <div className={isTransportCollapsed ? 'beatbox-stage-overlay-controls is-collapsed' : 'beatbox-stage-overlay-controls'}>
              <div className="beatbox-transport-top">
                <div className="beatbox-transport">
                  <IconButton
                    label="Previous"
                    title="Previous track"
                    onClick={previousTrack}
                    disabled={!hasTracks}
                    icon={<PrevIcon />}
                  />
                  <IconButton
                    label={isPlaying ? 'Pause' : 'Play'}
                    title={isPlaying ? 'Pause' : 'Play'}
                    onClick={togglePlayback}
                    disabled={!hasTracks}
                    icon={isPlaying ? <PauseIcon /> : <PlayIcon />}
                    isPrimary
                  />
                  <IconButton
                    label="Next"
                    title="Next track"
                    onClick={skipTrack}
                    disabled={!hasTracks}
                    icon={<NextIcon />}
                  />
                  <IconButton
                    label="Shuffle"
                    title={shuffleEnabled ? 'Disable shuffle' : 'Enable shuffle'}
                    onClick={() => {
                      updateShuffleEnabled(!shuffleEnabled);
                    }}
                    disabled={!hasTracks}
                    icon={<ShuffleIcon />}
                    isActive={shuffleEnabled}
                    activeTone="pink"
                  />
                  <div className="beatbox-transport-menu-anchor" ref={repeatMenuRef}>
                    <IconButton
                      label="Repeat"
                      title={`Repeat: ${repeatModeLabel}`}
                      onClick={() => setIsRepeatMenuOpen((value) => !value)}
                      disabled={!hasTracks}
                      icon={<RepeatIcon mode={repeatMode} />}
                      isActive={repeatMode !== 'off'}
                      activeTone="pink"
                    />
                    {isRepeatMenuOpen && hasTracks ? (
                      <div className="beatbox-transport-menu" role="menu" aria-label="Repeat mode">
                        <button
                          type="button"
                          role="menuitemradio"
                          aria-checked={repeatMode === 'off'}
                          className={repeatMode === 'off' ? 'beatbox-transport-menu-button is-selected' : 'beatbox-transport-menu-button'}
                          onClick={() => updateRepeatMode('off')}
                        >
                          <span>Repeat Off</span>
                          {repeatMode === 'off' ? <small>Selected</small> : null}
                        </button>
                        <button
                          type="button"
                          role="menuitemradio"
                          aria-checked={repeatMode === 'one'}
                          className={repeatMode === 'one' ? 'beatbox-transport-menu-button is-selected' : 'beatbox-transport-menu-button'}
                          onClick={() => updateRepeatMode('one')}
                        >
                          <span>Repeat Song</span>
                          {repeatMode === 'one' ? <small>Selected</small> : null}
                        </button>
                        <button
                          type="button"
                          role="menuitemradio"
                          aria-checked={repeatMode === 'all'}
                          className={repeatMode === 'all' ? 'beatbox-transport-menu-button is-selected' : 'beatbox-transport-menu-button'}
                          onClick={() => updateRepeatMode('all')}
                        >
                          <span>Repeat Playlist</span>
                          {repeatMode === 'all' ? <small>Selected</small> : null}
                        </button>
                      </div>
                    ) : null}
                  </div>
                </div>
                <button
                  type="button"
                  className="beatbox-collapse-button"
                  onClick={() => setIsTransportCollapsed((value) => !value)}
                  title={isTransportCollapsed ? 'Expand controls' : 'Collapse controls'}
                  aria-label={isTransportCollapsed ? 'Expand controls' : 'Collapse controls'}
                >
                  {isTransportCollapsed ? <ExpandIcon /> : <CollapseIcon />}
                </button>
              </div>
              {!isTransportCollapsed ? (
                <>
                  <label className="beatbox-volume">
                    <VolumeIcon />
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.01"
                      value={volume}
                      onChange={(event) => {
                        const nextVolume = Number(event.target.value);
                        setVolume(nextVolume);
                        if (audioRef.current) {
                          audioRef.current.volume = nextVolume;
                        }
                      }}
                    />
                  </label>
                  <label className="beatbox-progress-track" aria-label="Seek through track">
                    <span style={{ width: `${Math.max(2, progress * 100)}%` }} />
                    <input
                      type="range"
                      min="0"
                      max="1000"
                      step="1"
                      value={Math.round(progress * 1000)}
                      onChange={(event) => seekToProgress(Number(event.target.value) / 1000)}
                    />
                  </label>
                </>
              ) : null}
            </div>
          </>
        )}

        {isPlaylistOpen && hasTracks ? (
          <div className="beatbox-modal-scrim" onClick={closePlaylist}>
            <section className="beatbox-modal" onClick={(event) => event.stopPropagation()}>
              <div className="beatbox-modal-header">
                <div>
                  <span className="beatbox-modal-title">Playlist</span>
                  <small>{deleteMode ? 'Click a track to remove it' : 'Drag tracks to reorder'}</small>
                </div>
                <button type="button" className="beatbox-close" onClick={closePlaylist}>
                  <CloseIcon />
                </button>
              </div>
              <ul
                ref={playlistListRef}
                className="beatbox-modal-list"
                onDragOver={(event) => {
                  if (deleteMode) {
                    return;
                  }

                  event.preventDefault();
                  autoScrollPlaylistList(event.clientY);
                }}
                onDragLeave={(event) => {
                  if (event.currentTarget.contains(event.relatedTarget as Node | null)) {
                    return;
                  }

                  setDragOverTrackId(null);
                }}
              >
                {playlist.map((track, index) => (
                  <li
                    key={track.id}
                    className={[
                      'beatbox-modal-item',
                      index === currentIndex ? 'is-active' : '',
                      dragOverTrackId === track.id ? 'is-drop-target' : ''
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    draggable={!deleteMode}
                    onDragStart={() => {
                      dragTrackIdRef.current = track.id;
                      setDragOverTrackId(track.id);
                    }}
                    onDragOver={(event) => {
                      if (!deleteMode) {
                        event.preventDefault();
                        setDragOverTrackId(track.id);
                        autoScrollPlaylistList(event.clientY);
                      }
                    }}
                    onDragEnter={() => {
                      if (!deleteMode) {
                        setDragOverTrackId(track.id);
                      }
                    }}
                    onDrop={() => {
                      const sourceId = dragTrackIdRef.current;
                      if (!deleteMode && sourceId) {
                        moveTrack(sourceId, track.id);
                      }
                      clearPlaylistDragState();
                    }}
                    onDragEnd={clearPlaylistDragState}
                  >
                    <button
                      type="button"
                      className={deleteMode ? 'beatbox-modal-item-button is-delete' : 'beatbox-modal-item-button'}
                      onClick={() => {
                        if (deleteMode) {
                          removeTrack(track.id);
                          return;
                        }

                        if (shuffleEnabled && index !== currentIndex) {
                          pushCurrentTrackToShuffleHistory(currentIndex);
                        }

                        setCurrentIndex(index);
                        closePlaylist();
                      }}
                    >
                      {!deleteMode ? (
                        <span className="beatbox-modal-item-grip" aria-hidden="true">
                          <GripIcon />
                        </span>
                      ) : null}
                      <span className="beatbox-modal-item-copy">{track.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        ) : null}

        {isSettingsOpen ? (
          <div className="beatbox-modal-scrim" onClick={() => setIsSettingsOpen(false)}>
            <section className="beatbox-modal beatbox-settings-modal" onClick={(event) => event.stopPropagation()}>
              <div className="beatbox-modal-header">
                <div>
                  <span className="beatbox-modal-title">Settings</span>
                  <small>Visualizer and playback options</small>
                </div>
                <button type="button" className="beatbox-close" onClick={() => setIsSettingsOpen(false)}>
                  <CloseIcon />
                </button>
              </div>

              <label className="beatbox-field">
                <span>Visualizer</span>
                <div className="beatbox-select" ref={visualizerMenuRef}>
                  <button
                    type="button"
                    className={isVisualizerMenuOpen ? 'beatbox-select-button is-open' : 'beatbox-select-button'}
                    aria-haspopup="listbox"
                    aria-expanded={isVisualizerMenuOpen}
                    onClick={() => setIsVisualizerMenuOpen((value) => !value)}
                  >
                    <span>{selectedVisualizer.name}</span>
                    <CollapseIcon />
                  </button>
                  {isVisualizerMenuOpen ? (
                    <div className="beatbox-select-menu" role="listbox" aria-label="Visualizer">
                      {visualizers.map((entry) => {
                        const isSelected = entry.id === selectedVisualizer.id;

                        return (
                          <button
                            key={entry.id}
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            className={isSelected ? 'beatbox-select-option is-selected' : 'beatbox-select-option'}
                            onClick={() => {
                              setSelectedVisualizerId(entry.id);
                              setIsVisualizerMenuOpen(false);
                            }}
                          >
                            <span>{entry.name}</span>
                            {isSelected ? <small>Selected</small> : null}
                          </button>
                        );
                      })}
                    </div>
                  ) : null}
                </div>
              </label>

              <div className="beatbox-settings-scroll">
                <label className="beatbox-toggle">
                  <input
                    type="checkbox"
                    checked={autoplayOnAdd}
                    onChange={(event) => setAutoplayOnAdd(event.target.checked)}
                  />
                  <span>Autoplay on first load</span>
                </label>

                <label className="beatbox-field">
                  <span>Repeat</span>
                  <select value={repeatMode} onChange={(event) => updateRepeatMode(event.target.value as RepeatMode)}>
                    <option value="off">Off</option>
                    <option value="one">Repeat song</option>
                    <option value="all">Repeat playlist</option>
                  </select>
                </label>

                <label className="beatbox-toggle">
                  <input
                    type="checkbox"
                    checked={shuffleEnabled}
                    onChange={(event) => {
                      updateShuffleEnabled(event.target.checked);
                    }}
                  />
                  <span>Shuffle playlist</span>
                </label>
              </div>
            </section>
          </div>
        ) : null}
      </section>

      {errorMessage ? <p className="beatbox-error">{errorMessage}</p> : null}
    </main>
  );
}

function IconButton({
  icon,
  label,
  onClick,
  title,
  disabled = false,
  isActive = false,
  isPrimary = false,
  activeTone = 'default'
}: {
  icon: ReactNode;
  label: string;
  onClick: () => void;
  title: string;
  disabled?: boolean;
  isActive?: boolean;
  isPrimary?: boolean;
  activeTone?: 'default' | 'pink';
}) {
  const className = [
    'beatbox-icon-button',
    isActive ? 'is-active' : '',
    isActive && activeTone === 'pink' ? 'is-accent-pink' : '',
    isPrimary ? 'is-primary' : ''
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button type="button" className={className} aria-label={label} title={title} onClick={onClick} disabled={disabled}>
      {icon}
    </button>
  );
}

function SvgIcon({ children }: { children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

function PlusIcon() {
  return (
    <SvgIcon>
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </SvgIcon>
  );
}

function NewPlaylistIcon() {
  return (
    <SvgIcon>
      <path d="M4 7h9" />
      <path d="M4 12h9" />
      <path d="M4 17h6" />
      <path d="M17 8v8" />
      <path d="M13 12h8" />
    </SvgIcon>
  );
}

function TrashIcon() {
  return (
    <SvgIcon>
      <path d="M3 6h18" />
      <path d="M8 6V4h8v2" />
      <path d="M19 6l-1 14H6L5 6" />
      <path d="M10 10v6" />
      <path d="M14 10v6" />
    </SvgIcon>
  );
}

function ShuffleIcon() {
  return (
    <SvgIcon>
      <path d="M17 3h4v4" />
      <path d="M21 3l-6 6" />
      <path d="M5 7h4l3 3" />
      <path d="M5 17h4l3-3" />
      <path d="M15 15l6 6" />
      <path d="M17 21h4v-4" />
    </SvgIcon>
  );
}

function RepeatIcon({ mode }: { mode: RepeatMode }) {
  return (
    <span style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
      <SvgIcon>
        <path d="M17 7h3V4" />
        <path d="M17 17h3v3" />
        <path d="M3 11V9a2 2 0 0 1 2-2h15" />
        <path d="M21 13v2a2 2 0 0 1-2 2H4" />
      </SvgIcon>
      {mode === 'one' ? (
        <span
          style={{
            position: 'absolute',
            right: '-0.18rem',
            bottom: '-0.28rem',
            fontSize: '0.48rem',
            fontWeight: 700,
            lineHeight: 1,
            color: 'currentColor'
          }}
        >
          1
        </span>
      ) : null}
    </span>
  );
}

function PlaylistIcon() {
  return (
    <SvgIcon>
      <path d="M5 7h10" />
      <path d="M5 12h10" />
      <path d="M5 17h10" />
      <path d="M18 7v10" />
      <path d="M18 17a2 2 0 1 0 0 4a2 2 0 0 0 0-4Z" />
    </SvgIcon>
  );
}

function GearIcon() {
  return (
    <SvgIcon>
      <path d="M12 3l1.5 2.5l3-.2l.8 2.9l2.7 1.3l-1 2.8l1 2.8l-2.7 1.3l-.8 2.9l-3-.2L12 21l-1.5-2.5l-3 .2l-.8-2.9L4 14.5l1-2.8l-1-2.8l2.7-1.3l.8-2.9l3 .2L12 3Z" />
      <circle cx="12" cy="12" r="3.2" />
    </SvgIcon>
  );
}

function PlayIcon() {
  return (
    <SvgIcon>
      <path d="M9 7v10l8-5l-8-5Z" />
    </SvgIcon>
  );
}

function PauseIcon() {
  return (
    <SvgIcon>
      <path d="M9 7v10" />
      <path d="M15 7v10" />
    </SvgIcon>
  );
}

function PrevIcon() {
  return (
    <SvgIcon>
      <path d="M16 7l-7 5l7 5V7Z" />
      <path d="M8 7v10" />
    </SvgIcon>
  );
}

function NextIcon() {
  return (
    <SvgIcon>
      <path d="M8 7l7 5l-7 5V7Z" />
      <path d="M16 7v10" />
    </SvgIcon>
  );
}

function CloseIcon() {
  return (
    <SvgIcon>
      <path d="M6 6l12 12" />
      <path d="M18 6l-12 12" />
    </SvgIcon>
  );
}

function VolumeIcon() {
  return (
    <SvgIcon>
      <path d="M4 10h4l5-4v12l-5-4H4Z" />
      <path d="M17 9a4 4 0 0 1 0 6" />
    </SvgIcon>
  );
}

function GripIcon() {
  return (
    <SvgIcon>
      <circle cx="10" cy="8" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="16" cy="8" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="10" cy="13" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="16" cy="13" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="10" cy="18" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="16" cy="18" r="0.9" fill="currentColor" stroke="none" />
    </SvgIcon>
  );
}

function CollapseIcon() {
  return (
    <SvgIcon>
      <path d="M8 10l4 4l4-4" />
    </SvgIcon>
  );
}

function ExpandIcon() {
  return (
    <SvgIcon>
      <path d="M8 14l4-4l4 4" />
    </SvgIcon>
  );
}

function getRepeatModeLabel(mode: RepeatMode): string {
  if (mode === 'one') {
    return 'Repeat Song';
  }

  if (mode === 'all') {
    return 'Repeat Playlist';
  }

  return 'Repeat Off';
}

function formatBytes(value: number): string {
  if (value < 1024 * 1024) {
    return `${(value / 1024).toFixed(1)} KB`;
  }

  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}
