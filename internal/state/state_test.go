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

func TestAddTracksToPlaylistAddsValidTracksOnce(t *testing.T) {
	store := newTestStore(t)
	dir := t.TempDir()
	first := filepath.Join(dir, "first.mp3")
	second := filepath.Join(dir, "second.mp3")
	for _, track := range []string{first, second} {
		if err := os.WriteFile(track, []byte("test"), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := store.SetMusicDirs([]string{dir}); err != nil {
		t.Fatal(err)
	}
	if err := store.CreatePlaylist("Batch"); err != nil {
		t.Fatal(err)
	}

	added, err := store.AddTracksToPlaylist("Batch", []string{first, second, first})
	if err != nil {
		t.Fatal(err)
	}
	if len(added) != 2 || added[0] != first || added[1] != second {
		t.Fatalf("unexpected added tracks: %#v", added)
	}
	added, err = store.AddTracksToPlaylist("Batch", []string{first, second})
	if err != nil {
		t.Fatal(err)
	}
	if len(added) != 0 {
		t.Fatalf("expected duplicates to be skipped, got %#v", added)
	}

	playlists, err := store.GetPlaylists()
	if err != nil {
		t.Fatal(err)
	}
	for _, playlist := range playlists {
		if playlist.Name == "Batch" && len(playlist.Tracks) != 2 {
			t.Fatalf("unexpected playlist tracks: %#v", playlist.Tracks)
		}
	}
}

func TestAddTracksToPlaylistIsAtomicOnValidationError(t *testing.T) {
	store := newTestStore(t)
	dir := t.TempDir()
	valid := filepath.Join(dir, "valid.mp3")
	if err := os.WriteFile(valid, []byte("test"), 0o644); err != nil {
		t.Fatal(err)
	}
	if _, err := store.SetMusicDirs([]string{dir}); err != nil {
		t.Fatal(err)
	}
	if err := store.CreatePlaylist("Atomic"); err != nil {
		t.Fatal(err)
	}

	if _, err := store.AddTracksToPlaylist("Atomic", []string{valid, filepath.Join(dir, "missing.mp3")}); err == nil {
		t.Fatal("expected validation error")
	}
	playlists, err := store.GetPlaylists()
	if err != nil {
		t.Fatal(err)
	}
	for _, playlist := range playlists {
		if playlist.Name == "Atomic" && len(playlist.Tracks) != 0 {
			t.Fatalf("playlist was partially updated: %#v", playlist.Tracks)
		}
	}
}

func TestReorderPlaylistsPersistsCustomOrder(t *testing.T) {
	store := newTestStore(t)
	for _, name := range []string{"First", "Second", "Third"} {
		if err := store.CreatePlaylist(name); err != nil {
			t.Fatal(err)
		}
	}

	playlists, err := store.ReorderPlaylists([]string{"Third", "First", "Second"})
	if err != nil {
		t.Fatal(err)
	}
	assertPlaylistOrder(t, playlists, []string{FavoritesKey, "Third", "First", "Second"})

	loaded, err := store.GetPlaylists()
	if err != nil {
		t.Fatal(err)
	}
	assertPlaylistOrder(t, loaded, []string{FavoritesKey, "Third", "First", "Second"})
}

func TestReorderPlaylistsRejectsIncompleteOrder(t *testing.T) {
	store := newTestStore(t)
	for _, name := range []string{"First", "Second"} {
		if err := store.CreatePlaylist(name); err != nil {
			t.Fatal(err)
		}
	}

	if _, err := store.ReorderPlaylists([]string{"Second"}); err == nil {
		t.Fatal("expected incomplete order to fail")
	}
	loaded, err := store.GetPlaylists()
	if err != nil {
		t.Fatal(err)
	}
	assertPlaylistOrder(t, loaded, []string{FavoritesKey, "First", "Second"})
}

func assertPlaylistOrder(t *testing.T, playlists []Playlist, expected []string) {
	t.Helper()
	if len(playlists) != len(expected) {
		t.Fatalf("unexpected playlist count: got %d want %d", len(playlists), len(expected))
	}
	for i, name := range expected {
		if playlists[i].Name != name {
			t.Fatalf("unexpected playlist at %d: got %q want %q", i, playlists[i].Name, name)
		}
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
