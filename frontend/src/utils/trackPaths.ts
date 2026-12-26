import type { MusicFile } from '@/types/media';

// LiteSound runs on Windows. A change of path casing or slash style is not a missing file.
export function trackKey(path: string) {
  return path.replaceAll('/', '\\').toLowerCase();
}

export function indexTracks(files: MusicFile[]) {
  return new Map(files.map((file) => [trackKey(file.path), file]));
}

type Library = ReturnType<typeof indexTracks>;

export function playlistContents(paths: string[], library: Library) {
  const available: MusicFile[] = [];
  const unavailable: string[] = [];
  for (const path of paths) {
    const file = library.get(trackKey(path));
    if (file) available.push(file);
    else unavailable.push(path);
  }
  return { available, unavailable };
}

// The same song may occur twice. Keep its position in the original list, including
// entries hidden while the library is scanning or a drive is disconnected.
export function queueEntries(paths: string[], library: Library) {
  const entries: { file: MusicFile; position: number }[] = [];
  paths.forEach((path, position) => {
    const file = library.get(trackKey(path));
    if (file) entries.push({ file, position });
  });
  return entries;
}

export function takeQueuedTrack(paths: string[], library: Library, index: number) {
  const selected = queueEntries(paths, library)[index];
  if (!selected) return;
  const next = paths.slice();
  next.splice(selected.position, 1);
  return { file: selected.file, paths: next };
}

export function moveQueuedTrack(paths: string[], library: Library, index: number, offset: number) {
  const entries = queueEntries(paths, library);
  const from = entries[index]?.position;
  const to = entries[index + offset]?.position;
  if (from == null || to == null || from === to) return;
  const next = paths.slice();
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}
