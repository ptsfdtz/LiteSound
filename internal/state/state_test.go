package state

import (
	"os"
	"path/filepath"
	"testing"
)

func TestPlayerPreferencesDefaultsAndPersistence(t *testing.T) {
	store := newTestStore(t)

	preferences, err := store.GetPlayerPreferences()
	if err != nil {
		t.Fatal(err)
	}
	if preferences.Volume != 100 || preferences.PlayMode != "order" {
		t.Fatalf("unexpected defaults: %+v", preferences)
	}

	preferences, err = store.SetPlayerPreferences(0, "shuffle")
	if err != nil {
		t.Fatal(err)
	}
	if preferences.Volume != 0 || preferences.PlayMode != "shuffle" {
		t.Fatalf("unexpected saved preferences: %+v", preferences)
	}

	loaded, err := store.GetPlayerPreferences()
	if err != nil {
		t.Fatal(err)
	}
	if loaded != preferences {
		t.Fatalf("loaded preferences differ: got %+v want %+v", loaded, preferences)
	}
}

func TestPlaybackPositionOnlyUpdatesCurrentTrack(t *testing.T) {
	store := newTestStore(t)
	dir := t.TempDir()
	track := filepath.Join(dir, "track.mp3")
	if err := os.WriteFile(track, []byte("test"), 0o644); err != nil {
		t.Fatal(err)
	}
	if _, err := store.SetMusicDirs([]string{dir}); err != nil {
		t.Fatal(err)
	}
	if err := store.SetLastPlayed(track); err != nil {
		t.Fatal(err)
	}
	if err := store.SetPlaybackPosition(track, 42.5); err != nil {
		t.Fatal(err)
	}
	if err := store.SetPlaybackPosition(filepath.Join(dir, "stale.mp3"), 99); err != nil {
		t.Fatal(err)
	}

	record, err := store.GetLastPlayedRecord()
	if err != nil {
		t.Fatal(err)
	}
	if record.Position != 42.5 {
		t.Fatalf("unexpected position: %v", record.Position)
	}
}

func TestPlaybackQueuePersistsValidTracks(t *testing.T) {
	store := newTestStore(t)
	dir := t.TempDir()
	track := filepath.Join(dir, "track.mp3")
	if err := os.WriteFile(track, []byte("test"), 0o644); err != nil {
		t.Fatal(err)
	}
	if _, err := store.SetMusicDirs([]string{dir}); err != nil {
		t.Fatal(err)
	}

	queue, err := store.SetPlaybackQueue([]string{track, filepath.Join(dir, "missing.mp3")})
	if err != nil {
		t.Fatal(err)
	}
	if len(queue) != 1 || queue[0] != track {
		t.Fatalf("unexpected queue: %#v", queue)
	}
	loaded, err := store.GetPlaybackQueue()
	if err != nil {
		t.Fatal(err)
	}
	if len(loaded) != 1 || loaded[0] != track {
		t.Fatalf("unexpected loaded queue: %#v", loaded)
	}
}

func TestWindowStateEnforcesMinimumSize(t *testing.T) {
	store := newTestStore(t)
	if err := store.SetWindowState(WindowState{X: 20, Y: 30, Width: 400, Height: 300}); err != nil {
		t.Fatal(err)
	}
	window, err := store.GetWindowState()
	if err != nil {
		t.Fatal(err)
	}
	if window.Width != 904 || window.Height != 500 || window.X != 20 || window.Y != 30 {
		t.Fatalf("unexpected window state: %+v", window)
	}
}

func TestFiltersAndNotificationPreferencePersist(t *testing.T) {
	store := newTestStore(t)
	if err := store.SetFilters("Composer", "Album", "needle"); err != nil {
		t.Fatal(err)
	}
	composer, album, query, err := store.GetFilters()
	if err != nil {
		t.Fatal(err)
	}
	if composer != "Composer" || album != "Album" || query != "needle" {
		t.Fatalf("unexpected filters: %q %q %q", composer, album, query)
	}
	if err := store.SetPlaybackNotifications(true); err != nil {
		t.Fatal(err)
	}
	enabled, err := store.GetPlaybackNotifications()
	if err != nil || !enabled {
		t.Fatalf("unexpected notification preference: %v, %v", enabled, err)
	}
}

func newTestStore(t *testing.T) *Store {
	t.Helper()
	appName := "LiteSound-state-test-" + filepath.Base(t.TempDir())
	store := NewStore(appName)
	t.Cleanup(func() {
		if dir, err := store.ConfigDir(); err == nil {
			_ = os.RemoveAll(dir)
		}
	})
	return store
}
