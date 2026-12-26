import { useEffect, useMemo, useRef } from 'react';
import {
  FiltersBar,
  HeaderBar,
  PlayerBar,
  PlaylistSidebar,
  TrackList,
  UpdateDialog,
} from '@/components';
import type { TrackListHandle } from '@/components/TrackList/TrackList';
import { useMusicLibrary } from '@/hooks/useMusicLibrary';
import { usePlaylists } from '@/hooks/usePlaylists';
import { usePlayer } from '@/hooks/usePlayer';
import { useTheme } from '@/hooks/useTheme';
import { usePlaybackQueue } from '@/hooks/usePlaybackQueue';
import { findTrackByPath } from '@/utils/media';
import { indexTracks, playlistContents } from '@/utils/trackPaths';
import { UnavailableTracks } from '@/components/TrackList/UnavailableTracks';
import { Toaster } from '@/components/ui/sonner';
import { useUpdater } from '@/hooks/useUpdater';

function App() {
  const {
    musicDir,
    musicDirs,
    files,
    filteredFiles,
    status,
    isScanning,
    hasScanError,
    composerFilter,
    setComposerFilter,
    albumFilter,
    setAlbumFilter,
    trackQuery,
    setTrackQuery,
    composers,
    albums,
    lastPlayedPath,
    lastPlayedPosition,
    updateMusicDirs,
    refresh,
  } = useMusicLibrary();

  const {
    playlists,
    activePlaylist,
    selectPlaylist,
    createPlaylist,
    isCreatingPlaylist,
    deletePlaylist,
    addTracksToPlaylist,
    isAddingTracks,
    reorderPlaylists,
    isReorderingPlaylists,
    removeTrackFromPlaylist,
    favoritePaths,
    toggleFavorite,
  } = usePlaylists();

  const { theme, effectiveTheme, setTheme } = useTheme();
  const updater = useUpdater();
  const library = useMemo(() => indexTracks(files), [files]);
  const playbackQueue = usePlaybackQueue(library);

  const filteredPathSet = useMemo(
    () => new Set(filteredFiles.map((file) => file.path)),
    [filteredFiles],
  );

  const contents = useMemo(
    () => playlistContents(activePlaylist?.tracks ?? [], library),
    [activePlaylist, library],
  );

  const visibleFiles = useMemo(() => {
    if (activePlaylist) {
      return contents.available.filter((file) => filteredPathSet.has(file.path));
    }
    return filteredFiles;
  }, [activePlaylist, filteredFiles, contents, filteredPathSet]);

  const player = usePlayer({
    filteredFiles: visibleFiles,
    takeQueuedNext: playbackQueue.takeNext,
  });

  const hasRestoredRef = useRef(false);
  const trackListRef = useRef<TrackListHandle>(null);

  useEffect(() => {
    if (hasRestoredRef.current || !lastPlayedPath || !files.length) {
      return;
    }
    const match = findTrackByPath(files, lastPlayedPath);
    if (match) {
      hasRestoredRef.current = true;
      void player.selectTrack(match, { autoplay: false, initialPosition: lastPlayedPosition });
    }
  }, [files, lastPlayedPath, lastPlayedPosition]);

  return (
    <div className="fixed inset-0 flex h-full w-full flex-col gap-6 bg-[var(--app-bg)] px-8 pb-[30px] pt-5 max-[900px]:p-6">
      <HeaderBar
        title="LiteSound"
        onRefresh={refresh}
        musicDir={musicDir}
        musicDirs={musicDirs}
        onSetMusicDirs={updateMusicDirs}
        theme={theme}
        onSetTheme={setTheme}
        appVersion={updater.appVersion}
        isCheckingForUpdate={updater.isChecking}
        onCheckForUpdate={() => void updater.checkForUpdate(true)}
      />
      <FiltersBar
        composers={composers}
        composerFilter={composerFilter}
        onComposerChange={setComposerFilter}
        albums={albums}
        albumFilter={albumFilter}
        onAlbumChange={setAlbumFilter}
        trackQuery={trackQuery}
        onTrackQueryChange={setTrackQuery}
        status={status}
        isScanning={isScanning}
        hasScanError={hasScanError}
        trackCount={files.length}
      />
      <div className="grid max-h-[calc(100%-88px)] flex-1 grid-cols-[minmax(240px,320px)_1fr] gap-6 overflow-hidden max-[900px]:grid-cols-1">
        <PlaylistSidebar
          playlists={playlists}
          activePlaylist={activePlaylist}
          onSelectPlaylist={selectPlaylist}
          onCreatePlaylist={createPlaylist}
          isCreatingPlaylist={isCreatingPlaylist}
          onDeletePlaylist={deletePlaylist}
          onAddTracks={addTracksToPlaylist}
          isAddingTracks={isAddingTracks}
          onReorderPlaylists={reorderPlaylists}
          isReorderingPlaylists={isReorderingPlaylists}
          files={files}
          totalTracks={files.length}
        />
        <section className="flex min-h-0 min-w-0 flex-col gap-2">
          {activePlaylist && !isScanning && !hasScanError && contents.unavailable.length > 0 && (
            <UnavailableTracks
              key={activePlaylist.name}
              paths={contents.unavailable}
              onRemove={(path) => removeTrackFromPlaylist(activePlaylist.name, path)}
            />
          )}
          <TrackList
            ref={trackListRef}
            files={visibleFiles}
            active={player.active}
            favoritePaths={favoritePaths}
            playlistName={activePlaylist?.name}
            onToggleFavorite={toggleFavorite}
            onRemoveFromPlaylist={removeTrackFromPlaylist}
            onSelect={player.selectTrack}
            onPlayNext={playbackQueue.playNext}
            onAddToQueue={playbackQueue.addToQueue}
          />
        </section>
      </div>
      <PlayerBar
        active={player.active}
        isPlaying={player.isPlaying}
        duration={player.duration}
        position={player.position}
        hasTracks={visibleFiles.length > 0}
        canLocateActive={visibleFiles.some((file) => file.path === player.active?.path)}
        volume={player.volume}
        playMode={player.playMode}
        playModeLabel={player.playModeLabel}
        queue={playbackQueue.queue}
        onTogglePlay={player.togglePlay}
        onSeek={player.seekTo}
        onPrev={player.goPrev}
        onNext={player.goNext}
        onVolumeChange={player.setPlayerVolume}
        onToggleMute={player.toggleMute}
        onCyclePlayMode={player.cyclePlayMode}
        onLocateActive={() => trackListRef.current?.locateActiveTrack()}
        onPlayQueueItem={(index) => {
          const file = playbackQueue.playAt(index);
          if (file) void player.selectTrack(file);
        }}
        onMoveQueueItem={playbackQueue.move}
        onRemoveQueueItem={playbackQueue.removeAt}
        onClearQueue={playbackQueue.clear}
      />
      <Toaster theme={effectiveTheme} position="top-center" />
      <UpdateDialog
        release={updater.release}
        isInstalling={updater.isInstalling}
        onInstall={() => void updater.installUpdate()}
        onDismiss={updater.dismissUpdate}
      />
    </div>
  );
}

export default App;
