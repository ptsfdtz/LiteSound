import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { api } from '@/services/api';
import type { MusicFile } from '@/types/media';
import { useI18n } from '@/locales';

export function usePlaybackQueue(files: MusicFile[]) {
  const { t } = useI18n();
  const [paths, setPaths] = useState<string[]>([]);
  const pathsRef = useRef<string[]>([]);
  const persistQueueRef = useRef<Promise<void>>(Promise.resolve());

  const commit = useCallback(
    (next: string[]) => {
      pathsRef.current = next;
      setPaths(next);
      persistQueueRef.current = persistQueueRef.current
        .then(() => api.setPlaybackQueue(next))
        .then(() => undefined)
        .catch(() => {
          toast.error(t('queue.failedSave'));
        });
    },
    [t],
  );

  useEffect(() => {
    let mounted = true;
    api
      .getPlaybackQueue()
      .then((saved) => {
        if (!mounted) return;
        pathsRef.current = saved ?? [];
        setPaths(saved ?? []);
      })
      .catch(() => {
        if (mounted) toast.error(t('queue.failedLoad'));
      });
    return () => {
      mounted = false;
    };
  }, [t]);

  const fileMap = useMemo(() => new Map(files.map((file) => [file.path, file])), [files]);
  const queue = useMemo(
    () => paths.map((path) => fileMap.get(path)).filter((file): file is MusicFile => Boolean(file)),
    [fileMap, paths],
  );

  const addToQueue = (file: MusicFile) => {
    commit([...pathsRef.current, file.path]);
    toast.success(t('queue.added'));
  };

  const playNext = (file: MusicFile) => {
    commit([file.path, ...pathsRef.current]);
    toast.success(t('queue.playNextAdded'));
  };

  const takeNext = useCallback(() => {
    const [nextPath, ...rest] = pathsRef.current;
    if (!nextPath) return undefined;
    commit(rest);
    return fileMap.get(nextPath);
  }, [commit, fileMap]);

  const playAt = (index: number) => {
    const next = pathsRef.current[index];
    if (!next) return undefined;
    commit(pathsRef.current.filter((_, itemIndex) => itemIndex !== index));
    return fileMap.get(next);
  };

  const removeAt = (index: number) => {
    commit(pathsRef.current.filter((_, itemIndex) => itemIndex !== index));
  };

  const move = (index: number, offset: number) => {
    const target = index + offset;
    if (target < 0 || target >= pathsRef.current.length) return;
    const next = [...pathsRef.current];
    [next[index], next[target]] = [next[target], next[index]];
    commit(next);
  };

  const clear = () => commit([]);

  return { queue, addToQueue, playNext, takeNext, playAt, removeAt, move, clear };
}
