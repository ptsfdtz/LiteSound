package library

import (
	"encoding/json"
	"os"
	"path/filepath"
	"runtime"
	"strings"

	"LiteSound/internal/media"
)

const libraryCacheVersion = 1

type libraryCache struct {
	Version int                    `json:"version"`
	Tracks  map[string]cachedTrack `json:"tracks"`
}

type cachedTrack struct {
	File            media.MusicFile `json:"file"`
	Size            int64           `json:"size"`
	ModTimeUnixNano int64           `json:"modTimeUnixNano"`
}

func newLibraryCache() libraryCache {
	return libraryCache{
		Version: libraryCacheVersion,
		Tracks:  map[string]cachedTrack{},
	}
}

func cacheKey(path string) string {
	key := filepath.Clean(path)
	if runtime.GOOS == "windows" {
		key = strings.ToLower(key)
	}
	return key
}

func (s *Service) loadCache() libraryCache {
	if s == nil || s.store == nil {
		return newLibraryCache()
	}
	path, err := s.store.LibraryCacheFilePath()
	if err != nil {
		return newLibraryCache()
	}
	data, err := os.ReadFile(path)
	if err != nil || len(data) == 0 {
		return newLibraryCache()
	}
	cache := newLibraryCache()
	if err := json.Unmarshal(data, &cache); err != nil {
		return newLibraryCache()
	}
	if cache.Version != libraryCacheVersion || cache.Tracks == nil {
		return newLibraryCache()
	}
	return cache
}

func (s *Service) saveCache(cache libraryCache) error {
	if s == nil || s.store == nil {
		return nil
	}
	path, err := s.store.LibraryCacheFilePath()
	if err != nil {
		return err
	}
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return err
	}
	cache.Version = libraryCacheVersion
	if cache.Tracks == nil {
		cache.Tracks = map[string]cachedTrack{}
	}
	data, err := json.Marshal(cache)
	if err != nil {
		return err
	}
	tempFile, err := os.CreateTemp(filepath.Dir(path), "library-cache-*.tmp")
	if err != nil {
		return err
	}
	tempPath := tempFile.Name()
	if _, err := tempFile.Write(data); err != nil {
		_ = tempFile.Close()
		_ = os.Remove(tempPath)
		return err
	}
	if err := tempFile.Sync(); err != nil {
		_ = tempFile.Close()
		_ = os.Remove(tempPath)
		return err
	}
	if err := tempFile.Close(); err != nil {
		_ = os.Remove(tempPath)
		return err
	}
	if err := os.Chmod(tempPath, 0o644); err != nil {
		_ = os.Remove(tempPath)
		return err
	}
	if runtime.GOOS == "windows" {
		_ = os.Remove(path)
	}
	if err := os.Rename(tempPath, path); err != nil {
		_ = os.Remove(tempPath)
		return err
	}
	return nil
}
