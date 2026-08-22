import { FaHeart, FaRegHeart, FaTimes } from 'react-icons/fa';
import { forwardRef, useImperativeHandle, useMemo, useRef } from 'react';
import type { MusicFile } from '@/types/media';
import { useI18n } from '@/locales';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { ListEnd, ListPlus } from 'lucide-react';
import { displayTrackName } from '@/utils/media';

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
    const favoriteSet = useMemo(() => new Set(favoritePaths), [favoritePaths]);
    const activeTrackRef = useRef<HTMLDivElement>(null);
    const favoritesKey = '__favorites__';
    const showRemove = Boolean(playlistName && playlistName !== favoritesKey);

    useImperativeHandle(
      ref,
      () => ({
        locateActiveTrack: () => {
          activeTrackRef.current?.scrollIntoView({
            behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
              ? 'auto'
              : 'smooth',
            block: 'center',
          });
        },
      }),
      [],
    );

    return (
      <aside className="flex max-h-[calc(100vh-180px)] min-w-0 flex-col gap-2 overflow-y-auto overflow-x-hidden rounded-lg border border-border bg-card p-4 shadow-[0_16px_32px_var(--panel-glow)] max-[900px]:max-h-none">
        <div role="listbox" className="flex min-w-0 flex-col gap-2">
          {files.map((file) => {
            const isFavorite = favoriteSet.has(file.path);
            const isActive = active?.path === file.path;
            return (
              <div
                key={file.path}
                ref={isActive ? activeTrackRef : undefined}
                role="option"
                aria-selected={isActive}
                tabIndex={0}
                className={cn(
                  'group flex w-full min-w-0 cursor-pointer items-center justify-between gap-3 rounded-md border border-transparent px-3 py-2 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                  isActive
                    ? 'border-primary bg-secondary'
                    : 'hover:border-border hover:bg-secondary',
                )}
                onClick={() => onSelect(file)}
                onKeyDown={(event) => {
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
                      className="h-7 w-7 rounded-md opacity-0 transition-opacity pointer-events-none group-hover:pointer-events-auto group-hover:opacity-100"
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
                      'h-7 w-7 rounded-md opacity-0 transition-opacity pointer-events-none group-hover:pointer-events-auto group-hover:opacity-100',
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
          {!files.length && (
            <div className="px-3 py-2 text-sm text-muted-foreground">{t('track.noMatches')}</div>
          )}
        </div>
      </aside>
    );
  },
);
