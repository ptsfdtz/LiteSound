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
	dir := t.TempDir()
	t.Setenv("APPDATA", dir)
	t.Setenv("XDG_CONFIG_HOME", dir)
	t.Setenv("HOME", dir)
	return NewStore("LiteSound-state-test")
}

func TestFreshStoreCanSelectFavoritesBeforeFirstSave(t *testing.T) {
	store := newTestStore(t)
	playlists, err := store.GetPlaylists()
	if err != nil {
		t.Fatal(err)
	}
	assertPlaylistOrder(t, playlists, []string{FavoritesKey})
	if err := store.SetActivePlaylist(FavoritesKey); err != nil {
		t.Fatal(err)
	}
	name, err := store.GetActivePlaylist()
	if err != nil || name != FavoritesKey {
		t.Fatalf("unexpected active playlist %q, %v", name, err)
	}
}

func TestRemoveUnavailableReferenceLeavesFilesAndOtherPlaylistsIntact(t *testing.T) {
	store := newTestStore(t)
	dir := t.TempDir()
	gone := filepath.Join(dir, "gone.mp3")
	offline := filepath.Join(dir, "offline.flac")
	for _, path := range []string{gone, offline} {
		if err := os.WriteFile(path, []byte("fixture"), 0o600); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := store.SetMusicDirs([]string{dir}); err != nil {
		t.Fatal(err)
	}
	if err := store.CreatePlaylist("Custom"); err != nil {
		t.Fatal(err)
	}
	for _, list := range []string{FavoritesKey, "Custom"} {
		if _, err := store.AddTracksToPlaylist(list, []string{gone, offline}); err != nil {
			t.Fatal(err)
		}
	}
	if err := os.Remove(gone); err != nil {
		t.Fatal(err)
	}
	if err := store.RemoveFromPlaylist("Custom", gone); err != nil {
		t.Fatal(err)
	}
	if _, err := store.SetMusicDirs([]string{t.TempDir()}); err != nil {
		t.Fatal(err)
	}
	if err := store.RemoveFromPlaylist(FavoritesKey, offline); err != nil {
		t.Fatal(err)
	}
	lists, err := store.GetPlaylists()
	if err != nil {
		t.Fatal(err)
	}
	assertPlaylistOrder(t, lists, []string{FavoritesKey, "Custom"})
	if len(lists[0].Tracks) != 1 || lists[0].Tracks[0] != gone ||
		len(lists[1].Tracks) != 1 || lists[1].Tracks[0] != offline {
		t.Fatalf("removed unrelated records: %#v", lists)
	}
	if data, err := os.ReadFile(offline); err != nil || string(data) != "fixture" {
		t.Fatalf("removal changed local file: %v", err)
	}
	if err := store.AddToPlaylist("Custom", offline); err == nil {
		t.Fatal("adding out-of-library files must still fail")
	}
}

func TestSaveDoesNotRemoveConflictingDirectory(t *testing.T) {
	store := newTestStore(t)
	target, err := store.stateFilePath()
	if err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(target, 0o700); err != nil {
		t.Fatal(err)
	}
	if err := store.Save(State{}); err == nil {
		t.Fatal("unexpectedly overwrote a directory")
	}
	if info, err := os.Stat(target); err != nil || !info.IsDir() {
		t.Fatal("conflicting directory lost")
	}
}

func TestAudioExtensionOnDirectoryCannotEnterPlaybackState(t *testing.T) {
	store := newTestStore(t)
	dir := t.TempDir()
	folder := filepath.Join(dir, "folder.mp3")
	if err := os.Mkdir(folder, 0o700); err != nil {
		t.Fatal(err)
	}
	if _, err := store.SetMusicDirs([]string{dir}); err != nil {
		t.Fatal(err)
	}
	if err := store.AddToPlaylist(FavoritesKey, folder); err == nil {
		t.Fatal("added a directory to favorites")
	}
	if err := store.SetLastPlayed(folder); err == nil {
		t.Fatal("saved a directory as the last track")
	}
	if queue, err := store.SetPlaybackQueue([]string{folder}); err != nil || len(queue) != 0 {
		t.Fatalf("unexpected queue %#v, %v", queue, err)
	}
}
