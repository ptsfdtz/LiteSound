import test from 'node:test';
import assert from 'node:assert/strict';
import {
  indexTracks,
  moveQueuedTrack,
  playlistContents,
  queueEntries,
  takeQueuedTrack,
} from '../src/utils/trackPaths.ts';

const a = { path: 'D:/library/alpha.mp3' };
const b = { path: 'D:/library/beta.flac' };
const missing = 'E:/offline/gone.ogg';
const library = indexTracks([a, b]);

test('playlist matches Windows paths and leaves unavailable references in place', () => {
  const paths = ['d:\\LIBRARY\\beta.flac', missing, a.path];
  assert.deepEqual(playlistContents(paths, library), { available: [b, a], unavailable: [missing] });
  const refreshed = indexTracks([a, b, { path: missing }]);
  assert.deepEqual(playlistContents(paths, refreshed).unavailable, []);
});

test('next skips a missing first item and selects the first playable track', () => {
  const paths = [missing, a.path, b.path];
  assert.deepEqual(takeQueuedTrack(paths, library, 0), { file: a, paths: [missing, b.path] });
  assert.deepEqual(paths, [missing, a.path, b.path]);
});

test('a visible index identifies the correct occurrence even with duplicates and missing items', () => {
  const paths = [a.path, missing, b.path, a.path];
  assert.deepEqual(
    queueEntries(paths, library).map((x) => x.position),
    [0, 2, 3],
  );
  assert.deepEqual(takeQueuedTrack(paths, library, 2), {
    file: a,
    paths: [a.path, missing, b.path],
  });
  assert.deepEqual(takeQueuedTrack(paths, library, 1), {
    file: b,
    paths: [a.path, missing, a.path],
  });
});

test('moves swap the visible entries without disturbing a hidden path', () => {
  const paths = [a.path, missing, b.path];
  const moved = moveQueuedTrack(paths, library, 0, 1);
  assert.deepEqual(moved, [b.path, missing, a.path]);
  assert.deepEqual(moveQueuedTrack(moved, library, 1, -1), paths);
  assert.equal(moveQueuedTrack(paths, library, 0, -1), undefined);
  assert.equal(moveQueuedTrack(paths, library, 1, 1), undefined);
});

test('a partial library snapshot never consumes a hidden or out-of-range entry', () => {
  assert.equal(takeQueuedTrack([missing], library, 0), undefined);
  assert.equal(takeQueuedTrack([a.path], library, 1), undefined);
  assert.equal(moveQueuedTrack([a.path], library, -1, 1), undefined);
});
