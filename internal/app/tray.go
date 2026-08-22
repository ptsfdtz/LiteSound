package app

import "LiteSound/internal/system"

func (a *App) UpdateTrayPlayback(track string, isPlaying bool, playMode string) {
	if a.tray != nil {
		a.tray.UpdatePlayback(track, isPlaying, playMode)
	}
	if track == "" || !isPlaying {
		return
	}
	a.playbackMu.Lock()
	changed := track != a.lastNotified
	if changed {
		a.lastNotified = track
	}
	a.playbackMu.Unlock()
	if !changed || a.store == nil {
		return
	}
	enabled, err := a.store.GetPlaybackNotifications()
	if err == nil && enabled {
		go func() { _ = system.ShowPlaybackNotification(track) }()
	}
}
