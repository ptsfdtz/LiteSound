package app

import (
	"errors"
	"runtime"
	"strings"

	"LiteSound/internal/update"
	wailsruntime "github.com/wailsapp/wails/v2/pkg/runtime"
)

func (a *App) GetAppVersion() string {
	if a == nil || strings.TrimSpace(a.version) == "" {
		return "dev"
	}
	return strings.TrimSpace(a.version)
}

func (a *App) CheckForUpdate() (update.ReleaseInfo, error) {
	if a == nil || a.updater == nil {
		return update.ReleaseInfo{}, errors.New("update service unavailable")
	}
	return a.updater.CheckLatest(a.GetAppVersion(), runtime.GOOS, runtime.GOARCH)
}

func (a *App) InstallUpdate() error {
	if a == nil || a.updater == nil {
		return errors.New("update service unavailable")
	}
	info, err := a.CheckForUpdate()
	if err != nil {
		return err
	}
	if !info.HasUpdate {
		return errors.New("no update is available")
	}
	installerPath, err := a.updater.DownloadInstaller(info)
	if err != nil {
		return err
	}
	if err := a.updater.LaunchInstaller(installerPath); err != nil {
		return err
	}
	if a.ctx != nil {
		wailsruntime.Quit(a.ctx)
	}
	return nil
}
