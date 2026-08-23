import { Howl } from 'howler';
import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '@/services/api';
import type { MusicFile, PlayMode } from '@/types/media';
import { displayTrackName, pickRandomIndex } from '@/utils/media';
import { EventsOn } from '../../wailsjs/runtime/runtime';
import { useI18n } from '@/locales';
import { toast } from 'sonner';

type UsePlayerOptions = {
  filteredFiles: MusicFile[];
  takeQueuedNext?: () => MusicFile | undefined;
  onStatusChange?: (status: string) => void;
};

export function usePlayer(options: UsePlayerOptions) {
  const { t } = useI18n();
  const { filteredFiles, takeQueuedNext, onStatusChange } = options;
  const [active, setActive] = useState<MusicFile | undefined>(undefined);
  const [streamBaseURL, setStreamBaseURL] = useState('');
  const [isPlaying, setIsPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [position, setPosition] = useState(0);
  const [playMode, setPlayMode] = useState<PlayMode>('order');
  const [volume, setVolume] = useState(100);
  const howlRef = useRef<Howl | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastVolumeRef = useRef(100);
  const volumeRef = useRef(100);
  const positionRef = useRef(0);
  const lastPositionSaveRef = useRef(0);
  const preferencesReadyRef = useRef(false);
  const playModeRef = useRef<PlayMode>('order');
  const activeRef = useRef<MusicFile | undefined>(undefined);
  const filteredFilesRef = useRef<MusicFile[]>([]);
  const takeQueuedNextRef = useRef(takeQueuedNext);
  const mediaActionsRef = useRef({
    goPrev: () => {},
    goNext: () => {},
    seekTo: (_value: number) => {},
  });

  const activeIndex = useMemo(() => {
    if (!active) return -1;
    return filteredFiles.findIndex((file) => file.path === active.path);
  }, [active, filteredFiles]);

  useEffect(() => {
    playModeRef.current = playMode;
  }, [playMode]);

  useEffect(() => {
    positionRef.current = position;
  }, [position]);

  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  useEffect(() => {
    filteredFilesRef.current = filteredFiles;
  }, [filteredFiles]);

  useEffect(() => {
    takeQueuedNextRef.current = takeQueuedNext;
  }, [takeQueuedNext]);

  useEffect(() => {
    let mounted = true;
    api
      .getStreamBaseURL()
      .then((url) => {
        if (!mounted) return;
        setStreamBaseURL(url);
      })
      .catch(() => {
        if (!mounted) return;
        setStreamBaseURL('');
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    api
      .getPlayerPreferences()
      .then((preferences) => {
        if (!mounted) return;
        const next = Number.isFinite(preferences.volume)
          ? Math.min(100, Math.max(0, preferences.volume))
          : 100;
        const nextMode: PlayMode =
          preferences.playMode === 'repeat' || preferences.playMode === 'shuffle'
            ? preferences.playMode
            : 'order';
        setVolume(next);
        volumeRef.current = next;
        if (next > 0) {
          lastVolumeRef.current = next;
        }
        setPlayMode(nextMode);
        playModeRef.current = nextMode;
        preferencesReadyRef.current = true;
      })
      .catch(() => {
        if (!mounted) return;
        setVolume(100);
        volumeRef.current = 100;
        preferencesReadyRef.current = true;
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!preferencesReadyRef.current) return;
    const timer = setTimeout(() => {
      void api.setPlayerPreferences(volume, playMode);
    }, 250);
    return () => clearTimeout(timer);
  }, [playMode, volume]);

  useEffect(() => {
    return () => {
      if (howlRef.current) {
        howlRef.current.unload();
      }
      stopProgress();
    };
  }, []);

  const startProgress = () => {
    stopProgress();
    const step = () => {
      if (!howlRef.current) return;
      const current = Number(howlRef.current.seek() || 0);
      setPosition(current);
      positionRef.current = current;
      if (Date.now() - lastPositionSaveRef.current >= 2000 && activeRef.current) {
        lastPositionSaveRef.current = Date.now();
        void api.setPlaybackPosition(activeRef.current.path, current);
      }
      if (howlRef.current.playing()) {
        rafRef.current = requestAnimationFrame(step);
      }
    };
    rafRef.current = requestAnimationFrame(step);
  };

  const stopProgress = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  const handleTrackEnd = () => {
    const files = filteredFilesRef.current;
    const mode = playModeRef.current;
    const current = activeRef.current;
    if (!files.length) return;
    if (mode === 'repeat' && current) {
      void selectTrack(current);
      return;
    }
    const queued = takeQueuedNextRef.current?.();
    if (queued) {
      void selectTrack(queued);
      return;
    }
    const index = current ? files.findIndex((file) => file.path === current.path) : -1;
    if (mode === 'shuffle') {
      void selectTrack(files[pickRandomIndex(index, files.length)]);
      return;
    }
    const nextIndex = (index + 1) % files.length;
    void selectTrack(files[nextIndex]);
  };

  const selectTrack = async (
    file?: MusicFile,
    options?: { autoplay?: boolean; initialPosition?: number },
  ) => {
    if (!file) {
      setActive(undefined);
      return;
    }
    const shouldAutoplay = options?.autoplay !== false;
    const initialPosition = Math.max(0, options?.initialPosition ?? 0);
    if (activeRef.current && howlRef.current) {
      const previousPosition = Number(howlRef.current.seek() || positionRef.current || 0);
      void api.setPlaybackPosition(activeRef.current.path, previousPosition);
    }
    setActive(file);
    activeRef.current = file;
    onStatusChange?.(t('playerStatus.loadingFile', { name: file.name }));
    setPosition(0);
    positionRef.current = 0;
    try {
      const baseURL = streamBaseURL || (await api.getStreamBaseURL());
      if (!baseURL) {
        const message = t('playerStatus.streamUnavailable');
        onStatusChange?.(message);
        toast.error(message);
        return;
      }
      const url = new URL('/media', baseURL);
      url.searchParams.set('path', file.path);
      if (howlRef.current) {
        howlRef.current.unload();
      }
      await api.setLastPlayed(file.path);
      const howl = new Howl({
        src: [url.toString()],
        html5: true,
        volume: volumeRef.current / 100,
        onload: () => {
          const nextDuration = howl.duration() || 0;
          setDuration(nextDuration);
          const restoredPosition = Math.min(initialPosition, Math.max(0, nextDuration - 0.25));
          if (restoredPosition > 0) {
            howl.seek(restoredPosition);
            setPosition(restoredPosition);
            positionRef.current = restoredPosition;
          }
        },
        onplay: () => {
          setIsPlaying(true);
          startProgress();
        },
        onpause: () => {
          setIsPlaying(false);
          const current = Number(howl.seek() || positionRef.current || 0);
          void api.setPlaybackPosition(file.path, current);
        },
        onstop: () => {
          setIsPlaying(false);
          setPosition(0);
        },
        onend: () => {
          setIsPlaying(false);
          setPosition(0);
          positionRef.current = 0;
          void api.setPlaybackPosition(file.path, 0);
          handleTrackEnd();
        },
      });
      howlRef.current = howl;
      if (shouldAutoplay) {
        howl.play();
      } else {
        howl.load();
        setIsPlaying(false);
      }
      onStatusChange?.(t('status.ready'));
    } catch (err: any) {
      const message = err?.message ?? t('playerStatus.loadFailed');
      onStatusChange?.(message);
      toast.error(message);
    }
  };

  const togglePlay = () => {
    if (!howlRef.current) return;
    if (howlRef.current.playing()) {
      howlRef.current.pause();
      setIsPlaying(false);
      return;
    }
    howlRef.current.play();
  };

  const goPrev = () => {
    if (!filteredFiles.length) return;
    if (playMode === 'shuffle') {
      void selectTrack(filteredFiles[pickRandomIndex(activeIndex, filteredFiles.length)]);
      return;
    }
    const index = activeIndex === -1 ? 0 : activeIndex;
    const nextIndex = (index - 1 + filteredFiles.length) % filteredFiles.length;
    void selectTrack(filteredFiles[nextIndex]);
  };

  const goNext = () => {
    const queued = takeQueuedNextRef.current?.();
    if (queued) {
      void selectTrack(queued);
      return;
    }
    if (!filteredFiles.length) return;
    if (playMode === 'shuffle') {
      void selectTrack(filteredFiles[pickRandomIndex(activeIndex, filteredFiles.length)]);
      return;
    }
    const index = activeIndex === -1 ? -1 : activeIndex;
    const nextIndex = (index + 1) % filteredFiles.length;
    void selectTrack(filteredFiles[nextIndex]);
  };

  const seekTo = (value: number) => {
    if (!howlRef.current) return;
    const epsilon = 0.25;
    const safeMax = duration > epsilon ? duration - epsilon : 0;
    const target = Math.min(Math.max(0, value), safeMax || 0);
    howlRef.current.seek(target);
    setPosition(target);
    positionRef.current = target;
    if (activeRef.current) {
      void api.setPlaybackPosition(activeRef.current.path, target);
    }
  };

  const setPlayerVolume = (value: number) => {
    const next = Math.min(100, Math.max(0, Math.round(value)));
    setVolume(next);
    volumeRef.current = next;
    howlRef.current?.volume(next / 100);
    if (next > 0) {
      lastVolumeRef.current = next;
    }
  };

  const toggleMute = () => {
    if (volume === 0) {
      setPlayerVolume(lastVolumeRef.current || 50);
      return;
    }
    setPlayerVolume(0);
  };

  const cyclePlayMode = () => {
    setPlayMode((current) => {
      if (current === 'order') return 'repeat';
      if (current === 'repeat') return 'shuffle';
      return 'order';
    });
  };

  const playModeLabel = useMemo(() => {
    if (playMode === 'repeat') return t('player.playMode.repeat');
    if (playMode === 'shuffle') return t('player.playMode.shuffle');
    return t('player.playMode.order');
  }, [playMode, t]);

  mediaActionsRef.current = { goPrev, goNext, seekTo };

  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    navigator.mediaSession.metadata = active
      ? new MediaMetadata({
          title: displayTrackName(active),
          artist: active.composer?.trim() || undefined,
          album: active.album?.trim() || undefined,
        })
      : null;
    navigator.mediaSession.playbackState = active ? (isPlaying ? 'playing' : 'paused') : 'none';
  }, [active, isPlaying]);

  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    const setHandler = (action: MediaSessionAction, handler: MediaSessionActionHandler | null) => {
      try {
        navigator.mediaSession.setActionHandler(action, handler);
      } catch {
        // Older WebView2 versions may not support every action.
      }
    };
    setHandler('play', () => {
      if (howlRef.current && !howlRef.current.playing()) howlRef.current.play();
    });
    setHandler('pause', () => howlRef.current?.pause());
    setHandler('previoustrack', () => mediaActionsRef.current.goPrev());
    setHandler('nexttrack', () => mediaActionsRef.current.goNext());
    setHandler('seekto', (details) => {
      if (typeof details.seekTime === 'number') mediaActionsRef.current.seekTo(details.seekTime);
    });
    setHandler('seekbackward', (details) => {
      mediaActionsRef.current.seekTo(positionRef.current - (details.seekOffset ?? 10));
    });
    setHandler('seekforward', (details) => {
      mediaActionsRef.current.seekTo(positionRef.current + (details.seekOffset ?? 10));
    });
    return () => {
      [
        'play',
        'pause',
        'previoustrack',
        'nexttrack',
        'seekto',
        'seekbackward',
        'seekforward',
      ].forEach((action) => setHandler(action as MediaSessionAction, null));
    };
  }, []);

  useEffect(() => {
    if (!('mediaSession' in navigator) || !active || !duration || position > duration) return;
    try {
      navigator.mediaSession.setPositionState({
        duration,
        playbackRate: howlRef.current?.rate() || 1,
        position: Math.min(position, duration),
      });
    } catch {
      // Position state is optional on older WebView2 runtimes.
    }
  }, [active, duration, position]);

  useEffect(() => {
    const unsubscribePlay = EventsOn('hotkey:playpause', () => {
      if (!active && filteredFiles.length) {
        void selectTrack(filteredFiles[0]);
        return;
      }
      togglePlay();
    });
    const unsubscribeNext = EventsOn('hotkey:next', () => {
      goNext();
    });
    const unsubscribePrev = EventsOn('hotkey:prev', () => {
      goPrev();
    });
    const unsubscribeVolumeUp = EventsOn('hotkey:volumeup', () => {
      setPlayerVolume(volumeRef.current + 5);
    });
    const unsubscribeVolumeDown = EventsOn('hotkey:volumedown', () => {
      setPlayerVolume(volumeRef.current - 5);
    });
    return () => {
      unsubscribePlay();
      unsubscribeNext();
      unsubscribePrev();
      unsubscribeVolumeUp();
      unsubscribeVolumeDown();
    };
  }, [active, filteredFiles, goNext, goPrev, togglePlay, selectTrack]);

  useEffect(() => {
    const handleKeydown = (event: KeyboardEvent) => {
      if (event.code !== 'Space' && event.key !== ' ') return;
      const target = event.target as HTMLElement | null;
      const isEditable =
        target?.isContentEditable ||
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT';
      if (isEditable) return;
      event.preventDefault();
      if (!active && filteredFiles.length) {
        void selectTrack(filteredFiles[0]);
        return;
      }
      togglePlay();
    };
    window.addEventListener('keydown', handleKeydown);
    return () => {
      window.removeEventListener('keydown', handleKeydown);
    };
  }, [active, filteredFiles, selectTrack, togglePlay]);

  useEffect(() => {
    const track = active ? displayTrackName(active) : '';
    void api.updateTrayPlayback(track, isPlaying, playMode);
  }, [active, isPlaying, playMode]);

  useEffect(() => {
    const unsubscribePlayMode = EventsOn('tray:playmode', (mode) => {
      if (mode === 'order' || mode === 'repeat' || mode === 'shuffle') {
        setPlayMode(mode);
      }
    });
    return () => {
      unsubscribePlayMode();
    };
  }, []);

  return {
    active,
    isPlaying,
    duration,
    position,
    volume,
    playMode,
    playModeLabel,
    selectTrack,
    togglePlay,
    goPrev,
    goNext,
    seekTo,
    setPlayerVolume,
    toggleMute,
    cyclePlayMode,
  };
}
