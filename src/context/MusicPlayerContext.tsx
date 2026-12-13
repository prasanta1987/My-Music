import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Platform } from 'react-native';
import {
  createAudioPlaylist,
  requestNotificationPermissionsAsync,
  setAudioModeAsync,
  type AudioMetadata,
  type AudioPlaylist,
  type AudioPlaylistLoopMode,
  type AudioPlaylistStatus,
} from 'expo-audio';
import { fetchRadioStreamTitle } from '@/services/radioMetadata';
import { searchSaavnSongs } from '@/services/saavnApi';
import type { Song } from '@/types/music';

export function isRadioStreamUrl(url?: string, source?: Song['source']): boolean {
  if (source === 'radio') return true;
  if (source === 'local') return false;
  if (!url) return false;
  if (
    url.startsWith('file://') ||
    url.startsWith('content://') ||
    url.startsWith('blob:') ||
    url.includes('saavncdn.com')
  ) {
    return false;
  }
  return true;
}

interface MusicPlayerContextValue {
  songs: Song[];
  setSongs: (songs: Song[]) => void;
  query: string;
  setQuery: (query: string) => void;
  queue: Song[];
  queueIndex: number;
  playingSongId: string | null;
  currentSong: Song | null;
  liveMetadata: string | null;
  isLiveStream: boolean;
  isLoading: boolean;
  error: string | null;
  clearError: () => void;
  isPlaying: boolean;
  isBuffering: boolean;
  currentTime: number;
  duration: number;
  progress: number;
  shuffle: boolean;
  repeatMode: AudioPlaylistLoopMode;
  searchSong: (overrideQuery?: string) => Promise<void>;
  handlePlayPause: (song: Song, sourceList?: Song[]) => void;
  handleNextSong: () => void;
  handlePreviousSong: () => void;
  skipToQueueIndex: (index: number) => void;
  addToQueue: (song: Song) => void;
  seekToTime: (seconds: number) => void;
  seekByFraction: (fraction: number) => void;
  toggleShuffle: () => void;
  cycleRepeatMode: () => void;
  playPlaylistFromStart: (list: Song[], enableShuffle?: boolean) => void;
}

const MusicPlayerContext = createContext<MusicPlayerContextValue | null>(null);

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function toLockScreenMetadata(
  song: Song,
  liveTitle: string | null
): AudioMetadata {
  return {
    title: song.name,
    artist: liveTitle || song.artist,
    albumTitle: song.album,
    artworkUrl: song.image?.startsWith('http') ? song.image : undefined,
  };
}

export function MusicPlayerProvider({ children }: { children: ReactNode }) {
  const [songs, setSongs] = useState<Song[]>([]);
  const [query, setQuery] = useState('');
  const [queue, setQueue] = useState<Song[]>([]);
  const [queueIndex, setQueueIndex] = useState(0);
  const [playingSongId, setPlayingSongId] = useState<string | null>(null);
  const [currentSong, setCurrentSong] = useState<Song | null>(null);
  const [liveMetadataState, setLiveMetadataState] = useState<{
    songId: string;
    title: string;
  } | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [shuffle, setShuffle] = useState(true);
  const [repeatMode, setRepeatMode] = useState<AudioPlaylistLoopMode>('all');

  const playlistRef = useRef<AudioPlaylist | null>(null);
  const queueRef = useRef<Song[]>([]);
  const currentSongRef = useRef<Song | null>(null);
  const lockScreenActiveRef = useRef(false);
  const songsRef = useRef<Song[]>([]);
  const shuffleRef = useRef(shuffle);

  useEffect(() => {
    songsRef.current = songs;
  }, [songs]);

  useEffect(() => {
    shuffleRef.current = shuffle;
  }, [shuffle]);

  useEffect(() => {
    currentSongRef.current = currentSong;
  }, [currentSong]);

  const clearError = useCallback(() => setError(null), []);

  // Configure background audio session + singleton AudioPlaylist
  useEffect(() => {
    let mounted = true;

    const initAudio = async () => {
      try {
        if (Platform.OS === 'android') {
          await requestNotificationPermissionsAsync().catch(() => {});
        }
        await setAudioModeAsync({
          playsInSilentMode: true,
          shouldPlayInBackground: true,
          interruptionMode: 'doNotMix',
        });
      } catch (err) {
        console.warn('Failed to configure audio mode:', err);
      }

      if (!mounted) return;

      const playlist = createAudioPlaylist({
        sources: [],
        loop: 'all',
        updateInterval: 500,
      });
      playlistRef.current = playlist;

      const statusSub = playlist.addListener(
        'playlistStatusUpdate',
        (status: AudioPlaylistStatus) => {
          setIsPlaying(status.playing);
          setIsBuffering(status.isBuffering);
          setCurrentTime(status.currentTime || 0);
          setDuration(status.duration || 0);
        }
      );

      const trackSub = playlist.addListener(
        'trackChanged',
        ({ currentIndex }: { previousIndex: number; currentIndex: number }) => {
          const next = queueRef.current[currentIndex];
          if (!next) return;

          setQueueIndex(currentIndex);
          setCurrentSong(next);
          setPlayingSongId(next.id);
          setLiveMetadataState(null);
          setCurrentTime(0);
          setDuration(0);

          const metadata = toLockScreenMetadata(next, null);
          if (lockScreenActiveRef.current) {
            playlist.updateLockScreenMetadata(metadata);
          } else {
            playlist.setActiveForLockScreen(true, metadata, {
              showNextTrack: true,
              showPreviousTrack: true,
            });
            lockScreenActiveRef.current = true;
          }
        }
      );

      return () => {
        statusSub.remove();
        trackSub.remove();
      };
    };

    let cleanupListeners: (() => void) | undefined;
    initAudio().then((cleanup) => {
      cleanupListeners = cleanup;
    });

    return () => {
      mounted = false;
      cleanupListeners?.();
      const pl = playlistRef.current;
      if (pl) {
        try {
          if (lockScreenActiveRef.current) {
            pl.clearLockScreenControls();
            lockScreenActiveRef.current = false;
          }
          pl.destroy();
        } catch {
          // Ignore cleanup errors
        }
        playlistRef.current = null;
      }
    };
  }, []);

  const isLiveStream = Boolean(
    currentSong && isRadioStreamUrl(currentSong.url, currentSong.source)
  );
  const isRadioPlaying = isPlaying && isLiveStream;

  useEffect(() => {
    if (!isRadioPlaying || !currentSong) {
      return;
    }

    let cancelled = false;
    const poll = async () => {
      const title = await fetchRadioStreamTitle(currentSong.url);
      if (!cancelled && title) {
        setLiveMetadataState({ songId: currentSong.id, title });
        const pl = playlistRef.current;
        if (pl && lockScreenActiveRef.current) {
          pl.updateLockScreenMetadata(toLockScreenMetadata(currentSong, title));
        }
      }
    };

    poll();
    const timer = setInterval(poll, 15000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [isRadioPlaying, currentSong]);

  const liveMetadata =
    isRadioPlaying &&
    currentSong &&
    liveMetadataState?.songId === currentSong.id
      ? liveMetadataState.title
      : null;

  const searchSong = useCallback(
    async (overrideQuery?: string) => {
      const targetQuery = (overrideQuery ?? query).trim();
      if (!targetQuery) return;

      setIsLoading(true);
      setError(null);
      try {
        const fetched = await searchSaavnSongs(targetQuery);
        if (fetched.length > 0) {
          setSongs(fetched);
        } else {
          setSongs([]);
          setError('No songs found. Try another search.');
        }
      } catch {
        setError('Failed to fetch songs. Check your connection and try again.');
      } finally {
        setIsLoading(false);
      }
    },
    [query]
  );

  const activateTrackAt = useCallback((pl: AudioPlaylist, song: Song, idx: number) => {
    setQueueIndex(idx);
    setCurrentSong(song);
    setPlayingSongId(song.id);
    setLiveMetadataState(null);
    setCurrentTime(0);
    setDuration(0);

    const metadata = toLockScreenMetadata(song, null);
    if (lockScreenActiveRef.current) {
      pl.updateLockScreenMetadata(metadata);
    } else {
      pl.setActiveForLockScreen(true, metadata, {
        showNextTrack: true,
        showPreviousTrack: true,
      });
      lockScreenActiveRef.current = true;
    }
  }, []);

  const loadQueueAndPlay = useCallback(
    (startSong: Song, sourceList: Song[], useShuffle: boolean) => {
      const pl = playlistRef.current;
      if (!pl) return;

      const playable = sourceList.filter((s) => Boolean(s.url));
      if (!playable.some((s) => s.id === startSong.id)) {
        playable.unshift(startSong);
      }

      let orderedQueue: Song[];
      let startIndex = 0;

      if (useShuffle) {
        const rest = playable.filter((s) => s.id !== startSong.id);
        orderedQueue = [startSong, ...shuffleArray(rest)];
        startIndex = 0;
      } else {
        orderedQueue = playable;
        startIndex = Math.max(
          0,
          orderedQueue.findIndex((s) => s.id === startSong.id)
        );
      }

      queueRef.current = orderedQueue;
      setQueue(orderedQueue);

      pl.clear();
      for (const item of orderedQueue) {
        pl.add({ uri: item.url, name: item.name });
      }
      if (startIndex > 0) {
        pl.skipTo(startIndex);
      }

      activateTrackAt(pl, startSong, startIndex);
      pl.play();
    },
    [activateTrackAt]
  );

  const handlePlayPause = useCallback(
    (song: Song, sourceList?: Song[]) => {
      setError(null);
      if (!song?.url) {
        setError('Sorry, this track is not available for streaming.');
        return;
      }

      const pl = playlistRef.current;
      if (!pl) return;

      if (playingSongId === song.id) {
        if (isPlaying) {
          pl.pause();
        } else {
          pl.play();
        }
        return;
      }

      const activeList = sourceList ?? songsRef.current;
      const existingIdx = queueRef.current.findIndex((s) => s.id === song.id);
      const queueCoversList =
        activeList.length > 0 &&
        activeList.every(
          (s) => !s.url || queueRef.current.some((q) => q.id === s.id)
        );

      if (existingIdx !== -1 && queueCoversList) {
        pl.skipTo(existingIdx);
        activateTrackAt(pl, song, existingIdx);
        pl.play();
        return;
      }

      loadQueueAndPlay(song, activeList, shuffleRef.current);
    },
    [activateTrackAt, isPlaying, loadQueueAndPlay, playingSongId]
  );

  const playPlaylistFromStart = useCallback(
    (list: Song[], enableShuffle?: boolean) => {
      const playable = list.filter((s) => Boolean(s.url));
      if (playable.length === 0) {
        setError('No playable tracks in this list.');
        return;
      }
      const nextShuffle = enableShuffle ?? shuffleRef.current;
      if (enableShuffle !== undefined) {
        setShuffle(enableShuffle);
      }
      const firstSong = nextShuffle
        ? playable[Math.floor(Math.random() * playable.length)]
        : playable[0];
      loadQueueAndPlay(firstSong, playable, nextShuffle);
    },
    [loadQueueAndPlay]
  );

  const skipToQueueIndex = useCallback(
    (index: number) => {
      const pl = playlistRef.current;
      const target = queueRef.current[index];
      if (!pl || !target) return;
      pl.skipTo(index);
      activateTrackAt(pl, target, index);
      pl.play();
    },
    [activateTrackAt]
  );

  const addToQueue = useCallback(
    (song: Song) => {
      const pl = playlistRef.current;
      if (!pl || !song.url) return;
      if (queueRef.current.length === 0) {
        loadQueueAndPlay(song, [song], false);
        return;
      }
      if (queueRef.current.some((s) => s.id === song.id)) {
        return;
      }
      const nextQueue = [...queueRef.current, song];
      queueRef.current = nextQueue;
      setQueue(nextQueue);
      pl.add({ uri: song.url, name: song.name });
    },
    [loadQueueAndPlay]
  );

  const handleNextSong = useCallback(() => {
    const pl = playlistRef.current;
    if (!pl || queueRef.current.length === 0) return;
    pl.next();
    if (!pl.playing) {
      pl.play();
    }
  }, []);

  const handlePreviousSong = useCallback(() => {
    const pl = playlistRef.current;
    if (!pl || queueRef.current.length === 0) return;
    if (!isLiveStream && pl.currentTime > 3) {
      pl.seekTo(0).catch(() => {});
      return;
    }
    pl.previous();
    if (!pl.playing) {
      pl.play();
    }
  }, [isLiveStream]);

  const seekToTime = useCallback((seconds: number) => {
    const pl = playlistRef.current;
    if (!pl) return;
    const clamped = Math.max(0, seconds);
    pl.seekTo(clamped).catch(() => {});
    setCurrentTime(clamped);
  }, []);

  const seekByFraction = useCallback(
    (fraction: number) => {
      if (!duration || duration <= 0) return;
      const clamped = Math.min(1, Math.max(0, fraction));
      seekToTime(clamped * duration);
    },
    [duration, seekToTime]
  );

  const toggleShuffle = useCallback(() => {
    setShuffle((prev) => {
      const nextShuffle = !prev;
      const pl = playlistRef.current;
      const activeSong = currentSongRef.current;
      if (!pl || !activeSong || queueRef.current.length <= 1) {
        return nextShuffle;
      }

      const activeIdx = pl.currentIndex;
      const baseSongs = songsRef.current.filter((s) => Boolean(s.url));
      const pool = baseSongs.some((s) => s.id === activeSong.id)
        ? baseSongs
        : queueRef.current;

      for (let i = pl.trackCount - 1; i > activeIdx; i--) {
        pl.remove(i);
      }
      for (let i = 0; i < activeIdx; i++) {
        pl.remove(0);
      }

      const remaining = pool.filter((s) => s.id !== activeSong.id);
      let newTail: Song[];
      if (nextShuffle) {
        newTail = shuffleArray(remaining);
      } else {
        const idx = pool.findIndex((s) => s.id === activeSong.id);
        newTail =
          idx >= 0
            ? [...pool.slice(idx + 1), ...pool.slice(0, idx)]
            : remaining;
      }

      const nextQueue = [activeSong, ...newTail];
      queueRef.current = nextQueue;
      setQueue(nextQueue);
      setQueueIndex(0);
      for (const s of newTail) {
        pl.add({ uri: s.url, name: s.name });
      }

      return nextShuffle;
    });
  }, []);

  const cycleRepeatMode = useCallback(() => {
    setRepeatMode((prev) => {
      const next: AudioPlaylistLoopMode =
        prev === 'all' ? 'single' : prev === 'single' ? 'none' : 'all';
      if (playlistRef.current) {
        playlistRef.current.loop = next;
      }
      return next;
    });
  }, []);

  const progress =
    duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  return (
    <MusicPlayerContext.Provider
      value={{
        songs,
        setSongs,
        query,
        setQuery,
        queue,
        queueIndex,
        playingSongId,
        currentSong,
        liveMetadata,
        isLiveStream,
        isLoading,
        error,
        clearError,
        isPlaying,
        isBuffering,
        currentTime,
        duration,
        progress,
        shuffle,
        repeatMode,
        searchSong,
        handlePlayPause,
        handleNextSong,
        handlePreviousSong,
        skipToQueueIndex,
        addToQueue,
        seekToTime,
        seekByFraction,
        toggleShuffle,
        cycleRepeatMode,
        playPlaylistFromStart,
      }}
    >
      {children}
    </MusicPlayerContext.Provider>
  );
}

export function useMusicPlayer(): MusicPlayerContextValue {
  const ctx = useContext(MusicPlayerContext);
  if (!ctx) {
    throw new Error('useMusicPlayer must be used inside MusicPlayerProvider');
  }
  return ctx;
}
