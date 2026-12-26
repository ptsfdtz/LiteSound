import { useEffect, useState } from 'react';
import { api } from '@/services/api';
import type { Playlist } from '@/types/media';
import { useI18n } from '@/locales';
import { toast } from 'sonner';
import { trackKey } from '@/utils/trackPaths';

export function usePlaylists() {
  const { t } = useI18n();
  const favoritesKey = '__favorites__';
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [activePlaylist, setActivePlaylist] = useState<Playlist | undefined>(undefined);
  const [isAddingTracks, setIsAddingTracks] = useState(false);
  const [isCreatingPlaylist, setIsCreatingPlaylist] = useState(false);
  const [isReorderingPlaylists, setIsReorderingPlaylists] = useState(false);

  const favorites = playlists.find((playlist) => playlist.name === favoritesKey);
  const favoritePaths = favorites ? favorites.tracks : [];

  const initPlaylists = async () => {
    try {
      const [list, saved] = await Promise.all([api.getPlaylists(), api.getActivePlaylist()]);
      setPlaylists(list);
      const match = saved ? list.find((playlist) => playlist.name === saved) : undefined;
      setActivePlaylist(match);
    } catch (err: any) {
      const message = err?.message ?? t('playlistStatus.failedRefresh');
      toast.error(message);
    }
  };

  const refreshPlaylists = async () => {
    try {
      const list = await api.getPlaylists();
      setPlaylists(list);
      setActivePlaylist((current) => list.find((playlist) => playlist.name === current?.name));
    } catch (err: any) {
      const message = err?.message ?? t('playlistStatus.failedRefresh');
      toast.error(message);
    }
  };

  useEffect(() => {
    void initPlaylists();
  }, []);

  const selectPlaylist = async (playlist?: Playlist) => {
    setActivePlaylist(playlist);
    try {
      await api.setActivePlaylist(playlist?.name ?? '');
    } catch (err: any) {
      toast.error(err?.message ?? t('playlistStatus.failedRefresh'));
    }
  };

  const createPlaylist = async (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) {
      return false;
    }
    setIsCreatingPlaylist(true);
    try {
      await api.createPlaylist(trimmed);
      const message = t('playlistStatus.created');
      toast.success(message);
      await refreshPlaylists();
      return true;
    } catch (err: any) {
      const message = err?.message ?? t('playlistStatus.failedCreate');
      toast.error(message);
      return false;
    } finally {
      setIsCreatingPlaylist(false);
    }
  };

  const deletePlaylist = async (name: string) => {
    if (!name) return;
    try {
      await api.deletePlaylist(name);
      if (activePlaylist?.name === name) {
        setActivePlaylist(undefined);
        await api.setActivePlaylist('');
      }
      const message = t('playlistStatus.deleted');
      toast.success(message);
      await refreshPlaylists();
    } catch (err: any) {
      const message = err?.message ?? t('playlistStatus.failedDelete');
      toast.error(message);
    }
  };

  const toggleFavorite = async (path: string) => {
    if (!path) return;
    const isFavorite = favoritePaths.some((item) => trackKey(item) === trackKey(path));
    try {
      if (isFavorite) {
        await api.removeFromPlaylist(favoritesKey, path);
        const message = t('playlistStatus.unfavorited');
        toast.success(message);
      } else {
        await api.addToPlaylist(favoritesKey, path);
        const message = t('playlistStatus.favorited');
        toast.success(message);
      }
      await refreshPlaylists();
    } catch (err: any) {
      const message = err?.message ?? t('playlistStatus.failedFavorite');
      toast.error(message);
    }
  };

  const removeTrackFromPlaylist = async (playlistName: string, path: string) => {
    if (!playlistName || !path) return;
    try {
      await api.removeFromPlaylist(playlistName, path);
      const message = t('playlistStatus.removed');
      toast.success(message);
      await refreshPlaylists();
    } catch (err: any) {
      const message = err?.message ?? t('playlistStatus.failedRemove');
      toast.error(message);
    }
  };

  const addTracksToPlaylist = async (playlistName: string, trackPaths: string[]) => {
    if (!playlistName || !trackPaths.length) {
      const message = t('playlistStatus.selectPrompt');
      toast.info(message);
      return false;
    }
    setIsAddingTracks(true);
    try {
      const added = await api.addTracksToPlaylist(playlistName, trackPaths);
      await refreshPlaylists();
      toast.success(t('playlistStatus.added', { count: added.length }));
      return true;
    } catch (err: any) {
      const message = err?.message ?? t('playlistStatus.failedAdd');
      toast.error(message);
      return false;
    } finally {
      setIsAddingTracks(false);
    }
  };

  const reorderPlaylists = async (orderedNames: string[]) => {
    const previous = playlists;
    const playlistMap = new Map(playlists.map((playlist) => [playlist.name, playlist]));
    const favorites = playlists.find((playlist) => playlist.name === favoritesKey);
    const optimistic = [
      ...(favorites ? [favorites] : []),
      ...orderedNames
        .map((name) => playlistMap.get(name))
        .filter((playlist): playlist is Playlist => Boolean(playlist)),
    ];
    setPlaylists(optimistic);
    setIsReorderingPlaylists(true);
    try {
      const persisted = await api.reorderPlaylists(orderedNames);
      setPlaylists(persisted);
      if (activePlaylist) {
        setActivePlaylist(persisted.find((playlist) => playlist.name === activePlaylist.name));
      }
    } catch (err: any) {
      setPlaylists(previous);
      toast.error(err?.message ?? t('playlistStatus.failedReorder'));
    } finally {
      setIsReorderingPlaylists(false);
    }
  };

  return {
    playlists,
    activePlaylist,
    selectPlaylist,
    refreshPlaylists,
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
  };
}
