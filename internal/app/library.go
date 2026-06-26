package app

import (
	"LiteSound/internal/library"
	"LiteSound/internal/media"
	wailsruntime "github.com/wailsapp/wails/v2/pkg/runtime"
)

const libraryScanSnapshotEvent = "library:scan:snapshot"

func (a *App) GetMusicDir() string {
	if a.store == nil {
		return ""
	}
	dir, err := a.store.GetMusicDir()
	if err != nil {
		return ""
	}
	return dir
}

func (a *App) GetMusicDirs() ([]string, error) {
	if a.store == nil {
		return nil, nil
	}
	return a.store.ResolveMusicDirs()
}

func (a *App) SetMusicDir(path string) (string, error) {
	if a.store == nil {
		return "", nil
	}
	return a.store.SetMusicDir(path)
}

func (a *App) SetMusicDirs(paths []string) ([]string, error) {
	if a.store == nil {
		return nil, nil
	}
	return a.store.SetMusicDirs(paths)
}

func (a *App) ListMusicFiles() ([]media.MusicFile, error) {
	if a.library == nil {
		return nil, nil
	}
	return a.library.ListMusicFiles()
}

func (a *App) GetCachedMusicFiles() ([]media.MusicFile, error) {
	if a.library == nil {
		return nil, nil
	}
	return a.library.CachedMusicFiles()
}

func (a *App) RefreshMusicFiles() {
	if a.library == nil {
		return
	}
	a.library.StartLibraryScan(a.emitLibraryScanSnapshot)
}

func (a *App) ReadMusicFile(path string) ([]byte, error) {
	if a.library == nil {
		return nil, nil
	}
	return a.library.ReadMusicFile(path)
}

func (a *App) emitLibraryScanSnapshot(snapshot library.ScanSnapshot) {
	if a == nil || a.ctx == nil {
		return
	}
	wailsruntime.EventsEmit(a.ctx, libraryScanSnapshotEvent, snapshot)
}
