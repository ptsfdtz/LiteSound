package app

import "LiteSound/internal/system"

func (a *App) GetLaunchAtStartup() bool {
	return system.GetLaunchAtStartup()
}

func (a *App) SetLaunchAtStartup(enabled bool) (bool, error) {
	return system.SetLaunchAtStartup(enabled)
}
