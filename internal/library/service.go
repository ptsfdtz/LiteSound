package library

import (
	"errors"
	"io/fs"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"

	"LiteSound/internal/media"
	"LiteSound/internal/state"
)

type Service struct {
	store  *state.Store
	scanMu sync.Mutex
}

func New(store *state.Store) *Service {
	return &Service{store: store}
}

type ScanSnapshot struct {
	Files []media.MusicFile `json:"files"`
	Done  bool              `json:"done"`
	Error string            `json:"error,omitempty"`
}

type scanCallbacks struct {
	OnSnapshot func(ScanSnapshot)
}

const scanSnapshotInterval = 250 * time.Millisecond

func (s *Service) ListMusicFiles() ([]media.MusicFile, error) {
	s.scanMu.Lock()
	defer s.scanMu.Unlock()

	result, err := s.scanLocked(scanCallbacks{})
	if err != nil {
		return nil, err
	}
	return result.Files, nil
}

func (s *Service) StartLibraryScan(onSnapshot func(ScanSnapshot)) {
	if !s.scanMu.TryLock() {
		return
	}
	go func() {
		defer s.scanMu.Unlock()
		_, _ = s.scanLocked(scanCallbacks{OnSnapshot: onSnapshot})
	}()
}

func (s *Service) CachedMusicFiles() ([]media.MusicFile, error) {
	dirs, err := s.store.ResolveMusicDirs()
	if err != nil {
		return nil, err
	}
	if len(dirs) == 0 {
		return nil, errors.New("music directory not found")
	}
	cache := s.loadCache()
	files := make([]media.MusicFile, 0, len(cache.Tracks))
	for _, cached := range cache.Tracks {
		if cached.File.Path == "" {
			continue
		}
		if !media.IsPathWithinAnyCleanDir(dirs, cached.File.Path) {
			continue
		}
		files = append(files, cached.File)
	}
	sortMusicFiles(files)
	return files, nil
}

func (s *Service) scan(callbacks scanCallbacks) (ScanSnapshot, error) {
	s.scanMu.Lock()
	defer s.scanMu.Unlock()
	return s.scanLocked(callbacks)
}

func (s *Service) scanLocked(callbacks scanCallbacks) (ScanSnapshot, error) {
	dirs, err := s.store.ResolveMusicDirs()
	if err != nil {
		s.emitScanError(callbacks, err)
		return ScanSnapshot{}, err
	}
	if len(dirs) == 0 {
		err := errors.New("music directory not found")
		s.emitScanError(callbacks, err)
		return ScanSnapshot{}, err
	}
	cache := s.loadCache()
	nextTracks := make(map[string]cachedTrack, len(cache.Tracks))
	entriesByKey := make(map[string]media.MusicFile, len(cache.Tracks))
	seen := make(map[string]struct{})
	changed := false
	lastSnapshot := time.Time{}

	for key, cached := range cache.Tracks {
		if cached.File.Path == "" {
			continue
		}
		if !media.IsPathWithinAnyCleanDir(dirs, cached.File.Path) {
			continue
		}
		entriesByKey[key] = cached.File
	}

	for _, dir := range dirs {
		if dir == "" {
			continue
		}
		cleanDir, statErr := media.ResolveCleanPath(dir)
		if statErr != nil {
			s.emitScanError(callbacks, statErr)
			return ScanSnapshot{}, statErr
		}
		if _, statErr := os.Stat(cleanDir); statErr != nil {
			s.emitScanError(callbacks, statErr)
			return ScanSnapshot{}, statErr
		}
		err = filepath.WalkDir(cleanDir, func(path string, d os.DirEntry, walkErr error) error {
			if walkErr != nil {
				if errors.Is(walkErr, fs.ErrPermission) {
					return nil
				}
				return walkErr
			}
			if d.IsDir() {
				return nil
			}
			ext := strings.ToLower(filepath.Ext(d.Name()))
			if _, ok := media.AllowedAudioExt[ext]; !ok {
				return nil
			}
			abs, err := media.ResolveCleanPath(path)
			if err != nil {
				return err
			}
			key := cacheKey(abs)
			if _, ok := seen[key]; ok {
				return nil
			}
			seen[key] = struct{}{}
			info, err := d.Info()
			if err != nil {
				return err
			}

			cached, ok := cache.Tracks[key]
			if ok && cached.Size == info.Size() && cached.ModTimeUnixNano == info.ModTime().UnixNano() {
				if cached.File.Name != d.Name() || cached.File.Path != abs || cached.File.Ext != ext {
					changed = true
				}
				cached.File.Name = d.Name()
				cached.File.Path = abs
				cached.File.Ext = ext
			} else {
				composer, album := media.ReadAudioMetadata(path)
				cached = cachedTrack{
					File: media.MusicFile{
						Name:     d.Name(),
						Path:     abs,
						Ext:      ext,
						Composer: composer,
						Album:    album,
					},
					Size:            info.Size(),
					ModTimeUnixNano: info.ModTime().UnixNano(),
				}
				changed = true
			}
			nextTracks[key] = cached
			entriesByKey[key] = cached.File
			s.emitScanProgress(callbacks, entriesByKey, &lastSnapshot)
			return nil
		})
		if err != nil {
			s.emitScanError(callbacks, err)
			return ScanSnapshot{}, err
		}
	}

	if len(nextTracks) != len(cache.Tracks) {
		changed = true
	}
	if changed {
		cache.Tracks = nextTracks
		if err := s.saveCache(cache); err != nil {
			s.emitScanError(callbacks, err)
			return ScanSnapshot{}, err
		}
	}

	entries := filesFromTracks(nextTracks)
	snapshot := ScanSnapshot{Files: entries, Done: true}
	if callbacks.OnSnapshot != nil {
		callbacks.OnSnapshot(snapshot)
	}
	return snapshot, nil
}

func (s *Service) ReadMusicFile(path string) ([]byte, error) {
	if path == "" {
		return nil, errors.New("path is required")
	}
	if !media.IsAllowedAudio(path) {
		return nil, errors.New("unsupported audio type")
	}

	dirs, err := s.store.ResolveMusicDirs()
	if err != nil {
		return nil, err
	}
	absFile, err := media.ResolveExistingPath(path)
	if err != nil {
		return nil, err
	}

	if !media.IsPathWithinAnyDir(dirs, absFile) {
		return nil, errors.New("file not in music directory")
	}

	return os.ReadFile(absFile)
}

func (s *Service) emitScanProgress(callbacks scanCallbacks, entriesByKey map[string]media.MusicFile, lastSnapshot *time.Time) {
	if callbacks.OnSnapshot == nil {
		return
	}
	now := time.Now()
	if lastSnapshot != nil && !lastSnapshot.IsZero() && now.Sub(*lastSnapshot) < scanSnapshotInterval {
		return
	}
	if lastSnapshot != nil {
		*lastSnapshot = now
	}
	callbacks.OnSnapshot(ScanSnapshot{Files: filesFromMap(entriesByKey)})
}

func (s *Service) emitScanError(callbacks scanCallbacks, err error) {
	if callbacks.OnSnapshot == nil || err == nil {
		return
	}
	callbacks.OnSnapshot(ScanSnapshot{Done: true, Error: err.Error()})
}

func filesFromMap(entriesByKey map[string]media.MusicFile) []media.MusicFile {
	entries := make([]media.MusicFile, 0, len(entriesByKey))
	for _, entry := range entriesByKey {
		entries = append(entries, entry)
	}
	sortMusicFiles(entries)
	return entries
}

func filesFromTracks(tracks map[string]cachedTrack) []media.MusicFile {
	entries := make([]media.MusicFile, 0, len(tracks))
	for _, track := range tracks {
		entries = append(entries, track.File)
	}
	sortMusicFiles(entries)
	return entries
}

func sortMusicFiles(entries []media.MusicFile) {
	sort.Slice(entries, func(i, j int) bool {
		leftName := strings.ToLower(entries[i].Name)
		rightName := strings.ToLower(entries[j].Name)
		if leftName == rightName {
			return strings.ToLower(entries[i].Path) < strings.ToLower(entries[j].Path)
		}
		return leftName < rightName
	})
}
