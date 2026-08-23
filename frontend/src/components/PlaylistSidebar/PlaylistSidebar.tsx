import { FaPen, FaPlus, FaTrash } from 'react-icons/fa';
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useVirtualizer } from '@tanstack/react-virtual';
import type { MusicFile, Playlist } from '@/types/media';
import { Dropdown } from '@/components/common/Dropdown/Dropdown';
import { useI18n } from '@/locales';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { displayTrackName } from '@/utils/media';
import { GripVertical } from 'lucide-react';

type PlaylistSidebarProps = {
  playlists: Playlist[];
  activePlaylist?: Playlist;
  onSelectPlaylist: (playlist?: Playlist) => void;
  onCreatePlaylist: (name: string) => Promise<boolean>;
  isCreatingPlaylist: boolean;
  onDeletePlaylist: (name: string) => void;
  onAddTracks: (playlistName: string, trackPaths: string[]) => Promise<boolean>;
  isAddingTracks: boolean;
  onReorderPlaylists: (orderedNames: string[]) => void;
  isReorderingPlaylists: boolean;
  files: MusicFile[];
  totalTracks: number;
};

export function PlaylistSidebar(props: PlaylistSidebarProps) {
  const {
    playlists,
    activePlaylist,
    onSelectPlaylist,
    onCreatePlaylist,
    isCreatingPlaylist,
    onDeletePlaylist,
    onAddTracks,
    isAddingTracks,
    onReorderPlaylists,
    isReorderingPlaylists,
    files,
    totalTracks,
  } = props;
  const { t } = useI18n();

  const favoritesPlaylistKey = '__favorites__';

  const getPlaylistLabel = (playlist?: Playlist) => {
    if (!playlist) return '';
    return playlist.name === favoritesPlaylistKey ? t('playlist.favorites') : playlist.name;
  };

  const isFavoritesPlaylist = (playlist?: Playlist) => playlist?.name === favoritesPlaylistKey;

  const allFilter = '__all__';
  const unknownFilter = '__unknown__';

  const [isOpen, setIsOpen] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [selectedPlaylist, setSelectedPlaylist] = useState<Playlist | undefined>(activePlaylist);
  const [selectedTracks, setSelectedTracks] = useState<Record<string, boolean>>({});
  const [mode, setMode] = useState<'create' | 'edit'>('create');
  const [deleteTarget, setDeleteTarget] = useState<Playlist | null>(null);
  const [composerFilter, setComposerFilter] = useState(allFilter);
  const [albumFilter, setAlbumFilter] = useState(allFilter);
  const [trackQuery, setTrackQuery] = useState('');
  const trackListRef = useRef<HTMLDivElement>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  useEffect(() => {
    setSelectedPlaylist(activePlaylist);
  }, [activePlaylist]);

  const selectedCount = useMemo(
    () => Object.values(selectedTracks).filter(Boolean).length,
    [selectedTracks],
  );

  const composerOptions = useMemo(() => {
    const set = new Set<string>();
    files.forEach((file) => {
      const value = file.composer?.trim() ? file.composer.trim() : unknownFilter;
      set.add(value);
    });
    return [allFilter, ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [files]);

  const albumOptions = useMemo(() => {
    const set = new Set<string>();
    files.forEach((file) => {
      const value = file.album?.trim() ? file.album.trim() : unknownFilter;
      set.add(value);
    });
    return [allFilter, ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [files]);

  const filteredFiles = useMemo(() => {
    const query = trackQuery.trim().toLocaleLowerCase();
    return files.filter((file) => {
      const composerValue = file.composer?.trim() ? file.composer.trim() : unknownFilter;
      const albumValue = file.album?.trim() ? file.album.trim() : unknownFilter;
      const composerMatch = composerFilter === allFilter || composerFilter === composerValue;
      const albumMatch = albumFilter === allFilter || albumFilter === albumValue;
      const queryMatch = !query || displayTrackName(file).toLocaleLowerCase().includes(query);
      return composerMatch && albumMatch && queryMatch;
    });
  }, [albumFilter, composerFilter, files, trackQuery]);

  const existingTrackSet = useMemo(
    () => new Set(selectedPlaylist?.tracks ?? []),
    [selectedPlaylist],
  );
  const favoritesPlaylist = playlists.find((playlist) => isFavoritesPlaylist(playlist));
  const sortablePlaylists = playlists.filter((playlist) => !isFavoritesPlaylist(playlist));

  const trackVirtualizer = useVirtualizer({
    count: filteredFiles.length,
    getScrollElement: () => trackListRef.current,
    estimateSize: () => 36,
    initialRect: { width: 0, height: 240 },
    overscan: 8,
  });

  useLayoutEffect(() => {
    if (!isOpen) return;
    const frame = window.requestAnimationFrame(() => {
      trackVirtualizer.measure();
      trackVirtualizer.scrollToOffset(0);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [albumFilter, composerFilter, isOpen, trackQuery]);

  const renderFilterLabel = (value: string) => {
    if (value === allFilter) return t('filters.all');
    if (value === unknownFilter) return t('filters.unknown');
    return value;
  };

  const toggleTrack = (path: string, defaultChecked: boolean) => {
    setSelectedTracks((prev) => {
      const current = prev[path];
      const resolved = current ?? defaultChecked;
      return { ...prev, [path]: !resolved };
    });
  };

  const handleSelectAll = () => {
    if (!selectedPlaylist) return;
    const existing = new Set(selectedPlaylist.tracks);
    setSelectedTracks((prev) => {
      const next = { ...prev };
      filteredFiles.forEach((file) => {
        if (!existing.has(file.path)) {
          next[file.path] = true;
        }
      });
      return next;
    });
  };

  const handleCreate = async () => {
    if (!newPlaylistName.trim()) return;
    const created = newPlaylistName.trim();
    const succeeded = await onCreatePlaylist(created);
    if (succeeded) {
      setNewPlaylistName('');
      setIsOpen(false);
    }
  };

  const handleEdit = (playlist: Playlist) => {
    setSelectedPlaylist(playlist);
    onSelectPlaylist(playlist);
    setSelectedTracks({});
    setComposerFilter(allFilter);
    setAlbumFilter(allFilter);
    setTrackQuery('');
    setMode('edit');
    setIsOpen(true);
  };

  const handleDelete = (playlist: Playlist) => {
    if (isFavoritesPlaylist(playlist)) return;
    setDeleteTarget(playlist);
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    onDeletePlaylist(deleteTarget.name);
    setDeleteTarget(null);
  };

  const handleAdd = async () => {
    if (!selectedPlaylist) return;
    const existing = new Set(selectedPlaylist.tracks);
    const paths = Object.entries(selectedTracks)
      .filter(([, checked]) => checked)
      .map(([path]) => path)
      .filter((path) => !existing.has(path));
    const added = await onAddTracks(selectedPlaylist.name, paths);
    if (added) {
      setSelectedTracks({});
      setIsOpen(false);
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = sortablePlaylists.findIndex((playlist) => playlist.name === active.id);
    const newIndex = sortablePlaylists.findIndex((playlist) => playlist.name === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    onReorderPlaylists(arrayMove(sortablePlaylists, oldIndex, newIndex).map(({ name }) => name));
  };

  return (
    <aside className="flex min-w-0 flex-col gap-3 overflow-hidden rounded-lg border border-border bg-card p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="ml-2 text-base font-semibold">{t('playlist.title')}</div>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 rounded-[10px]"
          onClick={() => {
            setMode('create');
            setComposerFilter(allFilter);
            setAlbumFilter(allFilter);
            setTrackQuery('');
            setIsOpen(true);
          }}
          aria-label={t('playlist.createTitle')}
        >
          <FaPlus />
        </Button>
      </div>
      <div className="flex max-h-[400px] min-w-0 flex-col gap-2 overflow-y-auto overflow-x-hidden px-1 py-2">
        <div
          className={cn(
            'flex min-w-0 cursor-pointer items-center justify-between gap-2 rounded-lg border border-transparent px-2.5 py-2 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
            !activePlaylist && 'border-primary bg-secondary',
          )}
          onClick={() => onSelectPlaylist(undefined)}
          tabIndex={0}
          role="button"
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              onSelectPlaylist(undefined);
            }
          }}
        >
          <span className="min-w-0 truncate">{t('playlist.allTracks')}</span>
          <span className="shrink-0 text-xs text-muted-foreground">{totalTracks}</span>
        </div>
        {favoritesPlaylist && (
          <PlaylistRow
            playlist={favoritesPlaylist}
            label={getPlaylistLabel(favoritesPlaylist)}
            isActive={activePlaylist?.name === favoritesPlaylist.name}
            onSelect={onSelectPlaylist}
            onEdit={handleEdit}
            editLabel={t('playlist.editWithName', {
              name: getPlaylistLabel(favoritesPlaylist),
            })}
          />
        )}
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext
            items={sortablePlaylists.map((playlist) => playlist.name)}
            strategy={verticalListSortingStrategy}
          >
            {sortablePlaylists.map((playlist) => {
              const label = getPlaylistLabel(playlist);
              return (
                <SortablePlaylistRow
                  key={playlist.name}
                  playlist={playlist}
                  label={label}
                  isActive={activePlaylist?.name === playlist.name}
                  disabled={isReorderingPlaylists}
                  onSelect={onSelectPlaylist}
                  onEdit={handleEdit}
                  onDelete={handleDelete}
                  editLabel={t('playlist.editWithName', { name: label })}
                  deleteLabel={t('playlist.deleteWithName', { name: label })}
                  reorderLabel={t('playlist.reorderWithName', { name: label })}
                />
              );
            })}
          </SortableContext>
        </DndContext>
        {!playlists.length && (
          <div className="text-sm text-muted-foreground">{t('playlist.noPlaylists')}</div>
        )}
      </div>

      <Dialog
        open={isOpen}
        onOpenChange={(open) => {
          if (!isAddingTracks && !isCreatingPlaylist) setIsOpen(open);
        }}
      >
        <DialogContent
          aria-describedby={undefined}
          className="w-[min(600px,calc(100vw-32px))] max-w-[calc(100vw-32px)] rounded-lg border border-border bg-card p-4 shadow-[0_20px_40px_var(--panel-glow)]"
        >
          <DialogHeader>
            <DialogTitle>
              {mode === 'edit' ? t('playlist.edit') : t('playlist.createTitle')}
            </DialogTitle>
          </DialogHeader>
          <div className="flex min-w-0 flex-col gap-3">
            {mode === 'create' && (
              <div className="flex min-w-0 flex-col gap-3">
                <Input
                  autoFocus
                  placeholder={t('playlist.newNamePlaceholder')}
                  value={newPlaylistName}
                  onChange={(event) => setNewPlaylistName(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') void handleCreate();
                  }}
                  disabled={isCreatingPlaylist}
                />
                <div className="flex justify-end gap-2">
                  <Button
                    variant="secondary"
                    onClick={() => setIsOpen(false)}
                    disabled={isCreatingPlaylist}
                  >
                    {t('playlist.cancel')}
                  </Button>
                  <Button
                    onClick={() => void handleCreate()}
                    disabled={!newPlaylistName.trim() || isCreatingPlaylist}
                  >
                    {t('playlist.create')}
                  </Button>
                </div>
              </div>
            )}
            {mode === 'edit' && (
              <>
                <div className="grid min-w-0 grid-cols-2 gap-2 max-[560px]:grid-cols-1">
                  <Dropdown
                    value={composerFilter}
                    onChange={setComposerFilter}
                    options={composerOptions}
                    getOptionLabel={renderFilterLabel}
                    getOptionKey={(value) => value}
                    buttonLabel={`${t('filters.composer')}: ${renderFilterLabel(composerFilter)}`}
                    className="w-full min-w-0"
                  />
                  <Dropdown
                    value={albumFilter}
                    onChange={setAlbumFilter}
                    options={albumOptions}
                    getOptionLabel={renderFilterLabel}
                    getOptionKey={(value) => value}
                    buttonLabel={`${t('filters.album')}: ${renderFilterLabel(albumFilter)}`}
                    className="w-full min-w-0"
                  />
                </div>

                <Input
                  value={trackQuery}
                  onChange={(event) => setTrackQuery(event.target.value)}
                  placeholder={t('playlist.trackSearchPlaceholder')}
                  aria-label={t('playlist.trackSearchPlaceholder')}
                />

                <div
                  ref={trackListRef}
                  className="h-[clamp(160px,30vh,240px)] min-w-0 overflow-y-auto overflow-x-hidden rounded-lg border border-border bg-card p-2"
                >
                  <div
                    className="relative min-w-0"
                    style={{ height: `${trackVirtualizer.getTotalSize()}px` }}
                  >
                    {trackVirtualizer.getVirtualItems().map((virtualRow) => {
                      const file = filteredFiles[virtualRow.index];
                      const alreadyInPlaylist = existingTrackSet.has(file.path);
                      const isChecked = selectedTracks[file.path] ?? alreadyInPlaylist;
                      return (
                        <div
                          key={file.path}
                          className="absolute left-0 top-0 flex h-9 w-full min-w-0 items-center justify-between gap-2"
                          style={{ transform: `translateY(${virtualRow.start}px)` }}
                        >
                          <span className="min-w-0 flex-1 truncate text-sm">
                            {displayTrackName(file)}
                          </span>
                          <Checkbox
                            className="h-5 w-5 shrink-0"
                            checked={isChecked}
                            disabled={isAddingTracks}
                            onCheckedChange={() => toggleTrack(file.path, alreadyInPlaylist)}
                          />
                        </div>
                      );
                    })}
                  </div>
                  {!filteredFiles.length && (
                    <div className="px-2 py-1 text-sm text-muted-foreground">
                      {t('track.noMatches')}
                    </div>
                  )}
                </div>
                <div className="flex justify-end gap-2">
                  <Button
                    variant="secondary"
                    onClick={handleSelectAll}
                    disabled={!selectedPlaylist || filteredFiles.length === 0 || isAddingTracks}
                  >
                    {t('playlist.selectAll')}
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => setIsOpen(false)}
                    disabled={isAddingTracks}
                  >
                    {t('playlist.cancel')}
                  </Button>
                  <Button
                    variant="default"
                    className="min-w-[96px]"
                    onClick={() => void handleAdd()}
                    disabled={!selectedPlaylist || selectedCount === 0 || isAddingTracks}
                  >
                    {isAddingTracks
                      ? t('playlist.adding')
                      : selectedCount
                        ? t('playlist.addCount', { count: selectedCount })
                        : t('playlist.add')}
                  </Button>
                </div>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogContent
          aria-describedby={undefined}
          className="max-w-[480px] rounded-lg border border-border bg-card p-4 shadow-[0_20px_40px_var(--panel-glow)]"
        >
          <DialogHeader>
            <DialogTitle>{t('playlist.delete')}</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <div className="text-sm text-muted-foreground">
              {deleteTarget
                ? t('playlist.confirmDelete', { name: getPlaylistLabel(deleteTarget) })
                : ''}
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
                {t('playlist.cancel')}
              </Button>
              <Button variant="destructive" onClick={confirmDelete}>
                {t('playlist.delete')}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </aside>
  );
}

type PlaylistRowProps = {
  playlist: Playlist;
  label: string;
  isActive: boolean;
  onSelect: (playlist: Playlist) => void;
  onEdit: (playlist: Playlist) => void;
  onDelete?: (playlist: Playlist) => void;
  editLabel: string;
  deleteLabel?: string;
  dragHandle?: ReactNode;
  rowRef?: (node: HTMLDivElement | null) => void;
  style?: CSSProperties;
  isDragging?: boolean;
};

function PlaylistRow(props: PlaylistRowProps) {
  const {
    playlist,
    label,
    isActive,
    onSelect,
    onEdit,
    onDelete,
    editLabel,
    deleteLabel,
    dragHandle,
    rowRef,
    style,
    isDragging,
  } = props;

  return (
    <div
      ref={rowRef}
      style={style}
      className={cn(
        'group flex min-w-0 cursor-pointer items-center justify-between gap-2 rounded-lg border border-transparent px-2.5 py-2 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
        isActive && 'border-primary bg-secondary',
        isDragging && 'z-10 bg-secondary shadow-md',
      )}
      onClick={() => onSelect(playlist)}
      tabIndex={0}
      role="button"
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onSelect(playlist);
        }
      }}
    >
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <span className="flex shrink-0 items-center gap-1.5">
        {dragHandle}
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 rounded-md opacity-0 transition-opacity pointer-events-none group-hover:pointer-events-auto group-hover:opacity-100 focus:pointer-events-auto focus:opacity-100"
          onClick={(event) => {
            event.stopPropagation();
            onEdit(playlist);
          }}
          aria-label={editLabel}
          title={editLabel}
        >
          <FaPen className="h-3 w-3" />
        </Button>
        {onDelete && (
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 rounded-md opacity-0 transition-opacity pointer-events-none group-hover:pointer-events-auto group-hover:opacity-100 focus:pointer-events-auto focus:opacity-100"
            onClick={(event) => {
              event.stopPropagation();
              onDelete(playlist);
            }}
            aria-label={deleteLabel}
            title={deleteLabel}
          >
            <FaTrash className="h-3 w-3" />
          </Button>
        )}
        <span className="min-w-6 text-right text-xs text-muted-foreground">
          {playlist.tracks.length}
        </span>
      </span>
    </div>
  );
}

type SortablePlaylistRowProps = Omit<PlaylistRowProps, 'dragHandle' | 'rowRef' | 'style'> & {
  disabled: boolean;
  reorderLabel: string;
};

function SortablePlaylistRow(props: SortablePlaylistRowProps) {
  const { disabled, reorderLabel, ...rowProps } = props;
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: rowProps.playlist.name,
    disabled,
  });
  const style: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };
  const dragHandle = (
    <Button
      variant="ghost"
      size="icon"
      className="h-7 w-7 cursor-grab rounded-md opacity-0 transition-opacity pointer-events-none group-hover:pointer-events-auto group-hover:opacity-100 focus:pointer-events-auto focus:opacity-100 active:cursor-grabbing"
      disabled={disabled}
      onClick={(event) => event.stopPropagation()}
      aria-label={reorderLabel}
      title={reorderLabel}
      {...attributes}
      {...listeners}
    >
      <GripVertical className="h-4 w-4" />
    </Button>
  );

  return (
    <PlaylistRow
      {...rowProps}
      rowRef={setNodeRef}
      style={style}
      isDragging={isDragging}
      dragHandle={dragHandle}
    />
  );
}
