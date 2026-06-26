package library

import (
	"os"
	"path/filepath"
	"testing"
	"time"

	"LiteSound/internal/media"
	"LiteSound/internal/state"
)

func TestScanEmitsCachedFilesThenFinalIncrementalResult(t *testing.T) {
	tempDir := t.TempDir()
	musicDir := filepath.Join(tempDir, "music")
	if err := os.MkdirAll(musicDir, 0o755); err != nil {
		t.Fatal(err)
	}

	oldPath := filepath.Join(musicDir, "old.mp3")
	newPath := filepath.Join(musicDir, "new.mp3")
	deletedPath := filepath.Join(musicDir, "deleted.mp3")
	if err := os.WriteFile(oldPath, []byte("old"), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(newPath, []byte("new"), 0o644); err != nil {
		t.Fatal(err)
	}

	oldInfo, err := os.Stat(oldPath)
	if err != nil {
		t.Fatal(err)
	}
	oldAbs, err := media.ResolveCleanPath(oldPath)
	if err != nil {
		t.Fatal(err)
	}
	deletedAbs, err := media.ResolveCleanPath(deletedPath)
	if err != nil {
		t.Fatal(err)
	}
	newAbs, err := media.ResolveCleanPath(newPath)
	if err != nil {
		t.Fatal(err)
	}

	store := state.NewStore("LiteSound-test-" + time.Now().Format("20060102150405.000000000"))
	t.Cleanup(func() {
		if dir, err := store.ConfigDir(); err == nil {
			_ = os.RemoveAll(dir)
		}
	})
	if _, err := store.SetMusicDirs([]string{musicDir}); err != nil {
		t.Fatal(err)
	}

	service := New(store)
	cache := newLibraryCache()
	cache.Tracks[cacheKey(oldAbs)] = cachedTrack{
		File: media.MusicFile{
			Name:     "old.mp3",
			Path:     oldAbs,
			Ext:      ".mp3",
			Composer: "Cached Composer",
			Album:    "Cached Album",
		},
		Size:            oldInfo.Size(),
		ModTimeUnixNano: oldInfo.ModTime().UnixNano(),
	}
	cache.Tracks[cacheKey(deletedAbs)] = cachedTrack{
		File: media.MusicFile{
			Name: "deleted.mp3",
			Path: deletedAbs,
			Ext:  ".mp3",
		},
		Size:            1,
		ModTimeUnixNano: 1,
	}
	if err := service.saveCache(cache); err != nil {
		t.Fatal(err)
	}

	var snapshots []ScanSnapshot
	final, err := service.scan(scanCallbacks{
		OnSnapshot: func(snapshot ScanSnapshot) {
			snapshots = append(snapshots, snapshot)
		},
	})
	if err != nil {
		t.Fatal(err)
	}
	if len(snapshots) == 0 {
		t.Fatal("expected at least one scan snapshot")
	}
	first := snapshots[0]
	if !hasTrack(first.Files, oldAbs) {
		t.Fatalf("first snapshot should keep cached file visible: %#v", first.Files)
	}
	if !hasTrack(final.Files, oldAbs) {
		t.Fatalf("final result should include existing cached file: %#v", final.Files)
	}
	if !hasTrack(final.Files, newAbs) {
		t.Fatalf("final result should include newly discovered file: %#v", final.Files)
	}
	if hasTrack(final.Files, deletedAbs) {
		t.Fatalf("final result should remove deleted cached file: %#v", final.Files)
	}
}

func hasTrack(files []media.MusicFile, path string) bool {
	key := cacheKey(path)
	for _, file := range files {
		if cacheKey(file.Path) == key {
			return true
		}
	}
	return false
}
