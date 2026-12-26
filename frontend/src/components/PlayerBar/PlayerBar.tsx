import {
  FaListUl,
  FaPause,
  FaPlay,
  FaRandom,
  FaRetweet,
  FaStepBackward,
  FaStepForward,
  FaVolumeMute,
  FaVolumeUp,
} from 'react-icons/fa';
import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { displayTrackName, formatTime } from '@/utils/media';
import type { MusicFile, PlayMode } from '@/types/media';
import { useI18n } from '@/locales';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { ChevronDown, ChevronUp, ListMusic, Trash2, LocateFixed } from 'lucide-react';

type PlayerBarProps = {
  active?: MusicFile;
  isPlaying: boolean;
  duration: number;
  position: number;
  hasTracks: boolean;
  canLocateActive: boolean;
  volume: number;
  playMode: PlayMode;
  playModeLabel: string;
  queue: MusicFile[];
  onTogglePlay: () => void;
  onSeek: (value: number) => void;
  onPrev: () => void;
  onNext: () => void;
  onVolumeChange: (value: number) => void;
  onToggleMute: () => void;
  onCyclePlayMode: () => void;
  onLocateActive: () => void;
  onPlayQueueItem: (index: number) => void;
  onMoveQueueItem: (index: number, offset: number) => void;
  onRemoveQueueItem: (index: number) => void;
  onClearQueue: () => void;
};

function getPlayModeIcon(playMode: PlayMode) {
  if (playMode === 'repeat') return <FaRetweet />;
  if (playMode === 'shuffle') return <FaRandom />;
  return <FaListUl />;
}

export function PlayerBar(props: PlayerBarProps) {
  const {
    active,
    isPlaying,
    duration,
    position,
    hasTracks,
    canLocateActive,
    volume,
    playMode,
    playModeLabel,
    queue,
    onTogglePlay,
    onSeek,
    onPrev,
    onNext,
    onVolumeChange,
    onToggleMute,
    onCyclePlayMode,
    onLocateActive,
    onPlayQueueItem,
    onMoveQueueItem,
    onRemoveQueueItem,
    onClearQueue,
  } = props;
  const { t } = useI18n();

  const [isSeeking, setIsSeeking] = useState(false);
  const [seekValue, setSeekValue] = useState(0);
  const [isVolumeOpen, setIsVolumeOpen] = useState(false);
  const seekValueRef = useRef(0);
  const volumeCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const displayPosition = isSeeking ? seekValue : position;
  const clampedPosition = Math.min(displayPosition, duration || 0);
  const progressPercent = duration
    ? `${Math.min(100, Math.max(0, (clampedPosition / duration) * 100))}%`
    : '0%';
  const volumePercent = `${Math.min(100, Math.max(0, volume))}%`;

  useEffect(() => {
    seekValueRef.current = seekValue;
  }, [seekValue]);

  useEffect(() => {
    if (!isSeeking) {
      setSeekValue(clampedPosition);
    }
  }, [clampedPosition, isSeeking]);

  useEffect(() => {
    if (!isSeeking) return;
    const handleCommit = () => {
      setIsSeeking(false);
      onSeek(seekValueRef.current);
    };
    window.addEventListener('pointerup', handleCommit);
    window.addEventListener('pointercancel', handleCommit);
    return () => {
      window.removeEventListener('pointerup', handleCommit);
      window.removeEventListener('pointercancel', handleCommit);
    };
  }, [isSeeking, onSeek]);

  useEffect(
    () => () => {
      if (volumeCloseTimerRef.current) clearTimeout(volumeCloseTimerRef.current);
    },
    [],
  );

  const openVolume = () => {
    if (volumeCloseTimerRef.current) {
      clearTimeout(volumeCloseTimerRef.current);
      volumeCloseTimerRef.current = null;
    }
    setIsVolumeOpen(true);
  };

  const scheduleVolumeClose = () => {
    if (volumeCloseTimerRef.current) clearTimeout(volumeCloseTimerRef.current);
    volumeCloseTimerRef.current = setTimeout(() => {
      setIsVolumeOpen(false);
      volumeCloseTimerRef.current = null;
    }, 160);
  };

  return (
    <section className="mt-auto flex justify-center">
      <div className="flex w-[min(960px,100%)] flex-col gap-4 rounded-lg border border-border bg-card px-4 py-3 shadow-[0_16px_32px_var(--panel-glow)]">
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="secondary"
            size="icon"
            className="h-10 w-10 rounded-[10px]"
            onClick={onPrev}
            disabled={!hasTracks}
            aria-label={t('player.previous')}
          >
            <FaStepBackward />
          </Button>
          <Button
            variant="default"
            size="icon"
            className="h-10 w-10 rounded-[10px]"
            onClick={onTogglePlay}
            disabled={!active}
            aria-label={isPlaying ? t('player.pause') : t('player.play')}
          >
            {isPlaying ? <FaPause /> : <FaPlay />}
          </Button>
          <Button
            variant="secondary"
            size="icon"
            className="h-10 w-10 rounded-[10px]"
            onClick={onNext}
            disabled={!hasTracks && !queue.length}
            aria-label={t('player.next')}
          >
            <FaStepForward />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-10 w-10 rounded-[10px] text-muted-foreground"
            onClick={onLocateActive}
            disabled={!canLocateActive}
            aria-label={t('player.locateActive')}
            title={t('player.locateActive')}
          >
            <LocateFixed className="h-4 w-4" />
          </Button>
          <input
            className={cn('player-progress h-1.5 min-w-[180px] flex-1 cursor-pointer')}
            type="range"
            min={0}
            max={duration || 0}
            step={0.1}
            value={clampedPosition}
            onPointerDown={() => {
              if (!active) return;
              setIsSeeking(true);
              setSeekValue(clampedPosition);
            }}
            onChange={(event) => {
              const value = Number(event.target.value);
              setSeekValue(value);
              if (!isSeeking) {
                onSeek(value);
              }
            }}
            disabled={!active}
            style={{ '--progress': progressPercent } as CSSProperties}
          />
          <div className="ml-auto text-xs text-muted-foreground">
            {formatTime(clampedPosition)} / {formatTime(duration)}
          </div>
          <Button
            variant="secondary"
            size="icon"
            className="h-10 w-10 rounded-[10px]"
            onClick={onCyclePlayMode}
            disabled={!hasTracks}
            aria-label={playModeLabel}
            title={playModeLabel}
          >
            {getPlayModeIcon(playMode)}
          </Button>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="secondary"
                size="icon"
                className="relative h-10 w-10 rounded-[10px]"
                aria-label={t('queue.title')}
                title={t('queue.title')}
              >
                <ListMusic className="h-4 w-4" />
                {queue.length > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] leading-none text-primary-foreground">
                    {queue.length > 99 ? '99+' : queue.length}
                  </span>
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent
              side="top"
              align="end"
              className="w-80 rounded-lg border border-border bg-popover p-3 shadow-[0_18px_28px_var(--panel-glow)]"
            >
              <div className="mb-2 flex h-8 items-center justify-between gap-2">
                <span className="text-sm font-medium">{t('queue.title')}</span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 rounded-md"
                  onClick={onClearQueue}
                  disabled={!queue.length}
                  aria-label={t('queue.clear')}
                  title={t('queue.clear')}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
              <div className="flex max-h-72 flex-col gap-1 overflow-y-auto">
                {queue.map((file, index) => (
                  <div
                    key={`${file.path}-${index}`}
                    className="group flex h-9 min-w-0 items-center gap-1 rounded-md px-2 hover:bg-muted"
                  >
                    <button
                      type="button"
                      className="min-w-0 flex-1 truncate text-left text-sm outline-none focus-visible:text-primary"
                      onClick={() => onPlayQueueItem(index)}
                      title={displayTrackName(file)}
                    >
                      {displayTrackName(file)}
                    </button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 rounded-md"
                      onClick={() => onMoveQueueItem(index, -1)}
                      disabled={index === 0}
                      aria-label={t('queue.moveUp')}
                    >
                      <ChevronUp className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 rounded-md"
                      onClick={() => onMoveQueueItem(index, 1)}
                      disabled={index === queue.length - 1}
                      aria-label={t('queue.moveDown')}
                    >
                      <ChevronDown className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 rounded-md"
                      onClick={() => onRemoveQueueItem(index)}
                      aria-label={t('queue.remove')}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
                {!queue.length && (
                  <div className="px-2 py-4 text-center text-sm text-muted-foreground">
                    {t('queue.empty')}
                  </div>
                )}
              </div>
            </PopoverContent>
          </Popover>
          <div className="relative inline-flex items-center">
            <Popover open={isVolumeOpen} onOpenChange={setIsVolumeOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="secondary"
                  size="icon"
                  className="h-10 w-10 rounded-[10px]"
                  onClick={(event) => {
                    event.preventDefault();
                    onToggleMute();
                  }}
                  onPointerEnter={openVolume}
                  onPointerLeave={scheduleVolumeClose}
                  onFocus={openVolume}
                  onBlur={scheduleVolumeClose}
                  aria-label={volume === 0 ? t('player.unmute') : t('player.mute')}
                >
                  {volume === 0 ? <FaVolumeMute /> : <FaVolumeUp />}
                </Button>
              </PopoverTrigger>
              <PopoverContent
                side="top"
                align="center"
                className="w-16 rounded-lg border border-border bg-secondary p-3 shadow-[0_18px_28px_var(--panel-glow)]"
                onPointerEnter={openVolume}
                onPointerLeave={scheduleVolumeClose}
                onFocusCapture={openVolume}
                onBlurCapture={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                    scheduleVolumeClose();
                  }
                }}
              >
                <div className="flex flex-col items-center gap-2">
                  <div className="text-xs text-muted-foreground">{volume}%</div>
                  <input
                    className="volume-slider h-40 w-6 cursor-pointer outline-none focus:outline-none focus-visible:outline-none"
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={volume}
                    onChange={(event) => onVolumeChange(Number(event.target.value))}
                    style={{ '--volume': volumePercent } as CSSProperties}
                  />
                </div>
              </PopoverContent>
            </Popover>
          </div>
        </div>
      </div>
    </section>
  );
}
