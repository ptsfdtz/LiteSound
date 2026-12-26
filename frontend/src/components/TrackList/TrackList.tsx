import { FaHeart, FaRegHeart, FaTimes } from 'react-icons/fa';
import { forwardRef, useImperativeHandle, useMemo, useRef } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import type { MusicFile } from '@/types/media';
import { useI18n } from '@/locales';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { ListEnd, ListPlus } from 'lucide-react';
import { displayTrackName } from '@/utils/media';
import { trackKey } from '@/utils/trackPaths';

type TrackListProps = {
  files: MusicFile[];
  active?: MusicFile;
  favoritePaths: string[];
  playlistName?: string;
  onToggleFavorite: (path: string) => void;
  onRemoveFromPlaylist: (playlistName: string, path: string) => void;
  onSelect: (file?: MusicFile) => void;
  onPlayNext: (file: MusicFile) => void;
  onAddToQueue: (file: MusicFile) => void;
};

export type TrackListHandle = {
  locateActiveTrack: () => void;
};

export const TrackList = forwardRef<TrackListHandle, TrackListProps>(
  function TrackList(props, ref) {
    const {
      files,
      active,
      favoritePaths,
      playlistName,
      onToggleFavorite,
      onRemoveFromPlaylist,
      onSelect,
      onPlayNext,
      onAddToQueue,
    } = props;
    const { t } = useI18n();
    const favoriteSet = useMemo(() => new Set(favoritePaths.map(trackKey)), [favoritePaths]);
    const scrollRef = useRef<HTMLElement>(null);
    const favoritesKey = '__favorites__';
    const showRemove = Boolean(playlistName && playlistName !== favoritesKey);
    const activeIndex = useMemo(
      () => (active ? files.findIndex((file) => file.path === active.path) : -1),
      [active, files],
    );
    const rowVirtualizer = useVirtualizer({
      count: files.length,
      getScrollElement: () => scrollRef.current,
      estimateSize: () => 44,
      overscan: 8,
    });

    useImperativeHandle(
      ref,
      () => ({
        locateActiveTrack: () => {
          if (activeIndex >= 0) {
            rowVirtualizer.scrollToIndex(activeIndex, { align: 'center' });
          }
        },
      }),
      [activeIndex, rowVirtualizer],
    );

    return (
      <aside
        ref={scrollRef}
        className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 overflow-y-auto overflow-x-hidden rounded-lg border border-border bg-card p-4 shadow-[0_16px_32px_var(--panel-glow)]"
      >
        <div
          role="listbox"
          className="relative min-w-0 shrink-0"
          style={{ height: `${rowVirtualizer.getTotalSize()}px` }}
        >
          {rowVirtualizer.getVirtualItems().map((virtualRow) => {
            const file = files[virtualRow.index];
            const isFavorite = favoriteSet.has(trackKey(file.path));
            const isActive = active?.path === file.path;
            return (
              <div
                key={file.path}
                role="option"
                aria-selected={isActive}
                tabIndex={0}
                className={cn(
                  'group absolute left-0 top-0 flex h-9 w-full min-w-0 cursor-pointer items-center justify-between gap-3 rounded-md border border-transparent px-3 py-2 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                  isActive
                    ? 'border-primary bg-secondary'
                    : 'hover:border-border hover:bg-secondary',
                )}
                style={{ transform: `translateY(${virtualRow.start}px)` }}
                onClick={() => onSelect(file)}
                onKeyDown={(event) => {
                  if (event.target !== event.currentTarget) return;
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    onSelect(file);
                  }
                }}
              >
                <span className="min-w-0 flex-1 truncate text-sm leading-snug">
                  {displayTrackName(file)}
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 rounded-md opacity-0 transition-opacity pointer-events-none group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100"
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      onPlayNext(file);
                    }}
                    aria-label={t('queue.playNext')}
                    title={t('queue.playNext')}
                  >
                    <ListEnd className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 rounded-md opacity-0 transition-opacity pointer-events-none group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100"
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      onAddToQueue(file);
                    }}
                    aria-label={t('queue.add')}
                    title={t('queue.add')}
                  >
                    <ListPlus className="h-3.5 w-3.5" />
                  </Button>
                  {showRemove && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 rounded-md opacity-0 transition-opacity pointer-events-none group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:opacity-100"
                      onClick={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        onRemoveFromPlaylist(playlistName || '', file.path);
                      }}
                      aria-label={t('track.removeFromPlaylist')}
                    >
                      <FaTimes className="h-3 w-3" />
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    className={cn(
                      'h-7 w-7 rounded-md opacity-0 transition-opacity pointer-events-none group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:opacity-100',
                      isFavorite && 'text-primary',
                    )}
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      onToggleFavorite(file.path);
                    }}
                    aria-label={isFavorite ? t('track.unfavorite') : t('track.favorite')}
                  >
                    {isFavorite ? (
                      <FaHeart className="h-3 w-3" />
                    ) : (
                      <FaRegHeart className="h-3 w-3" />
                    )}
                  </Button>
                  {isActive && (
                    <span className="text-xs text-muted-foreground">{t('track.playing')}</span>
                  )}
                </span>
              </div>
            );
          })}
        </div>
        {!files.length && (
          <div className="px-3 py-2 text-sm text-muted-foreground">{t('track.noMatches')}</div>
        )}
      </aside>
    );
  },
);
