import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { api } from '@/services/api';
import type { MusicFile } from '@/types/media';
import { useI18n } from '@/locales';
import { moveQueuedTrack, queueEntries, takeQueuedTrack } from '@/utils/trackPaths';

export function usePlaybackQueue(library: Map<string, MusicFile>) {
  const { t } = useI18n();
  const [paths, setPaths] = useState<string[]>([]);
  const pathsRef = useRef<string[]>([]);
  const savedRef = useRef<string[]>();
  const persistQueueRef = useRef<Promise<void>>(Promise.resolve());
  const translateRef = useRef(t);
  translateRef.current = t;

  const apply = useCallback((next: string[]) => {
    pathsRef.current = next;
    setPaths(next);
  }, []);

  useEffect(() => {
    let mounted = true;
    api
      .getPlaybackQueue()
      .then((saved) => {
        if (!mounted) return;
        savedRef.current = saved ?? [];
        apply(savedRef.current);
      })
      .catch(() => {
        if (mounted) toast.error(translateRef.current('queue.failedLoad'));
      });
    return () => {
      mounted = false;
    };
  }, [apply]);

  const commit = useCallback(
    (next: string[], success?: string) => {
      // Do not replace a saved queue with a partial one before our initial read completes.
      if (!savedRef.current) {
        toast.error(t('queue.failedLoad'));
        return;
      }
      apply(next);
      persistQueueRef.current = persistQueueRef.current.then(async () => {
        try {
          // The backend may discard missing files. Only apply the result if no newer edit exists.
          const saved = await api.setPlaybackQueue(next);
          savedRef.current = saved ?? [];
          if (pathsRef.current === next) apply(savedRef.current);
          if (success) toast.success(success);
        } catch {
          if (pathsRef.current === next && savedRef.current) apply(savedRef.current);
          toast.error(t('queue.failedSave'));
        }
      });
    },
    [apply, t],
  );

  const queue = useMemo(
    () => queueEntries(paths, library).map(({ file }) => file),
    [library, paths],
  );

  const addToQueue = (file: MusicFile) => {
    commit([...pathsRef.current, file.path], t('queue.added'));
  };
  const playNext = (file: MusicFile) => {
    commit([file.path, ...pathsRef.current], t('queue.playNextAdded'));
  };
  const playAt = useCallback(
    (index: number) => {
      const selected = takeQueuedTrack(pathsRef.current, library, index);
      if (!selected) return;
      commit(selected.paths);
      return selected.file;
    },
    [commit, library],
  );
  const takeNext = useCallback(() => playAt(0), [playAt]);
  const removeAt = (index: number) => {
    playAt(index);
  };
  const move = (index: number, offset: number) => {
    const next = moveQueuedTrack(pathsRef.current, library, index, offset);
    if (next) commit(next);
  };
  const clear = () => commit([]);

  return { queue, addToQueue, playNext, takeNext, playAt, removeAt, move, clear };
}
