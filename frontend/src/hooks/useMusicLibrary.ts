import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '@/services/api';
import type { LibraryScanSnapshot, MusicFile } from '@/types/media';
import { useI18n } from '@/locales';
import { toast } from 'sonner';
import { EventsOn } from '../../wailsjs/runtime/runtime';

export function useMusicLibrary() {
  const { t } = useI18n();
  const [musicDir, setMusicDir] = useState('');
  const [musicDirs, setMusicDirs] = useState<string[]>([]);
  const [files, setFiles] = useState<MusicFile[]>([]);
  const [status, setStatus] = useState(t('status.loading'));
  const [composerFilter, setComposerFilter] = useState('All');
  const [albumFilter, setAlbumFilter] = useState('All');
  const [trackQuery, setTrackQuery] = useState('');
  const [lastPlayedPath, setLastPlayedPath] = useState('');
  const [lastPlayedAt, setLastPlayedAt] = useState(0);
  const filesRef = useRef<MusicFile[]>([]);

  const applyFiles = useCallback((list: MusicFile[]) => {
    filesRef.current = list;
    setFiles(list);
  }, []);

  const setLibraryStatus = useCallback(
    (list: MusicFile[], scanning = false) => {
      if (scanning) {
        setStatus(t('status.scanning', { count: list.length }));
        return;
      }
      setStatus(list.length ? t('status.ready') : t('status.noFiles'));
    },
    [t],
  );

  const startScan = useCallback(async () => {
    setLibraryStatus(filesRef.current, true);
    try {
      await api.refreshMusicFiles();
    } catch (err: any) {
      const message = err?.message ?? t('status.failedRefresh');
      setStatus(message);
      toast.error(message);
    }
  }, [setLibraryStatus, t]);

  useEffect(() => {
    let mounted = true;
    const unsubscribe = EventsOn('library:scan:snapshot', (snapshot: LibraryScanSnapshot) => {
      if (!mounted) return;
      if (snapshot.error) {
        const message = snapshot.error || t('status.failedRefresh');
        setStatus(message);
        toast.error(message);
        return;
      }
      const list = snapshot.files ?? [];
      applyFiles(list);
      setLibraryStatus(list, !snapshot.done);
    });

    Promise.all([
      api.getMusicDirs(),
      api.getCachedMusicFiles(),
      api.getLastPlayedRecord(),
      api.getFilters(),
    ])
      .then(([dirs, cachedFiles, lastPlayed, filters]) => {
        if (!mounted) return;
        setMusicDirs(dirs);
        setMusicDir(dirs[0] ?? '');
        applyFiles(cachedFiles);
        setLibraryStatus(cachedFiles, true);
        setLastPlayedPath(lastPlayed?.path || '');
        setLastPlayedAt(lastPlayed?.playedAt || 0);
        const [savedComposer, savedAlbum] = filters ?? [];
        if (savedComposer) {
          setComposerFilter(savedComposer);
        }
        if (savedAlbum) {
          setAlbumFilter(savedAlbum);
        }
        void startScan();
      })
      .catch((err) => {
        if (!mounted) return;
        const message = err?.message ?? t('status.failedLoad');
        setStatus(message);
        toast.error(message);
      });
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [applyFiles, setLibraryStatus, startScan, t]);

  useEffect(() => {
    void api.setFilters(composerFilter, albumFilter);
  }, [composerFilter, albumFilter]);

  const refresh = startScan;

  const updateMusicDirs = async (paths: string[]) => {
    setStatus(t('status.updatingDir'));
    try {
      const nextDirs = await api.setMusicDirs(paths);
      setMusicDirs(nextDirs);
      setMusicDir(nextDirs[0] ?? '');
      applyFiles([]);
      await startScan();
    } catch (err: any) {
      const message = err?.message ?? t('status.failedUpdateDir');
      setStatus(message);
      toast.error(message);
    }
  };

  const composers = useMemo(() => {
    const set = new Set<string>();
    files.forEach((file) => {
      const name = file.composer?.trim() || 'Unknown';
      set.add(name);
    });
    return ['All', ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [files]);

  const albums = useMemo(() => {
    const set = new Set<string>();
    files.forEach((file) => {
      const name = file.album?.trim() || 'Unknown';
      set.add(name);
    });
    return ['All', ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [files]);

  const filteredFiles = useMemo(() => {
    const query = trackQuery.trim().toLowerCase();
    return files.filter((file) => {
      const composer = file.composer?.trim() || 'Unknown';
      const album = file.album?.trim() || 'Unknown';
      if (composerFilter !== 'All' && composer !== composerFilter) {
        return false;
      }
      if (albumFilter !== 'All' && album !== albumFilter) {
        return false;
      }
      if (query && !file.name.toLowerCase().includes(query)) {
        return false;
      }
      return true;
    });
  }, [files, composerFilter, albumFilter, trackQuery]);

  return {
    musicDir,
    musicDirs,
    files,
    status,
    setStatus,
    composerFilter,
    setComposerFilter,
    albumFilter,
    setAlbumFilter,
    trackQuery,
    setTrackQuery,
    lastPlayedPath,
    updateMusicDirs,
    refresh,
    composers,
    albums,
    filteredFiles,
    lastPlayedAt,
  };
}
