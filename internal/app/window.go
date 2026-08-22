package app

import (
	"LiteSound/internal/state"
	wailsruntime "github.com/wailsapp/wails/v2/pkg/runtime"
)

func (a *App) SaveWindowState() error {
	if a == nil || a.ctx == nil || a.store == nil {
		return nil
	}
	width, height := wailsruntime.WindowGetSize(a.ctx)
	x, y := wailsruntime.WindowGetPosition(a.ctx)
	return a.store.SetWindowState(state.WindowState{
		X:         x,
		Y:         y,
		Width:     width,
		Height:    height,
		Maximized: wailsruntime.WindowIsMaximised(a.ctx),
	})
}

func (a *App) restoreWindowState() {
	if a == nil || a.ctx == nil || a.store == nil {
		return
	}
	window, err := a.store.GetWindowState()
	if err != nil || window.Width == 0 || window.Height == 0 {
		return
	}
	wailsruntime.WindowSetSize(a.ctx, window.Width, window.Height)
	if window.X > -10000 && window.X < 10000 && window.Y > -10000 && window.Y < 10000 {
		wailsruntime.WindowSetPosition(a.ctx, window.X, window.Y)
	}
	if window.Maximized {
		wailsruntime.WindowMaximise(a.ctx)
	}
}
