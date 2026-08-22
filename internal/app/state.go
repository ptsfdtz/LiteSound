package app

import "LiteSound/internal/state"

func (a *App) GetActivePlaylist() (string, error) {
	if a.store == nil {
		return "", nil
	}
	return a.store.GetActivePlaylist()
}

func (a *App) SetActivePlaylist(name string) error {
	if a.store == nil {
		return nil
	}
	return a.store.SetActivePlaylist(name)
}

func (a *App) GetLastPlayed() (string, error) {
	if a.store == nil {
		return "", nil
	}
	return a.store.GetLastPlayed()
}

func (a *App) GetLastPlayedRecord() (state.LastPlayedRecord, error) {
	if a.store == nil {
		return state.LastPlayedRecord{}, nil
	}
	return a.store.GetLastPlayedRecord()
}

func (a *App) SetLastPlayed(path string) error {
	if a.store == nil {
		return nil
	}
	return a.store.SetLastPlayed(path)
}

func (a *App) SetPlaybackPosition(path string, position float64) error {
	if a.store == nil {
		return nil
	}
	return a.store.SetPlaybackPosition(path, position)
}

func (a *App) GetPlayerPreferences() (state.PlayerPreferences, error) {
	if a.store == nil {
		return state.PlayerPreferences{Volume: 100, PlayMode: "order"}, nil
	}
	return a.store.GetPlayerPreferences()
}

func (a *App) SetPlayerPreferences(volume int, playMode string) (state.PlayerPreferences, error) {
	if a.store == nil {
		return state.PlayerPreferences{Volume: volume, PlayMode: playMode}, nil
	}
	return a.store.SetPlayerPreferences(volume, playMode)
}

func (a *App) GetPlaybackQueue() ([]string, error) {
	if a.store == nil {
		return []string{}, nil
	}
	return a.store.GetPlaybackQueue()
}

func (a *App) SetPlaybackQueue(paths []string) ([]string, error) {
	if a.store == nil {
		return paths, nil
	}
	return a.store.SetPlaybackQueue(paths)
}

func (a *App) GetFilters() (string, string, string, error) {
	if a.store == nil {
		return "", "", "", nil
	}
	return a.store.GetFilters()
}

func (a *App) SetFilters(composer string, album string, query string) error {
	if a.store == nil {
		return nil
	}
	return a.store.SetFilters(composer, album, query)
}

func (a *App) GetPlaybackNotifications() (bool, error) {
	if a.store == nil {
		return false, nil
	}
	return a.store.GetPlaybackNotifications()
}

func (a *App) SetPlaybackNotifications(enabled bool) error {
	if a.store == nil {
		return nil
	}
	return a.store.SetPlaybackNotifications(enabled)
}
