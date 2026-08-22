//go:build windows

package system

import (
	"os"
	"strconv"

	"golang.org/x/sys/windows/registry"
)

const startupValueName = "LiteSound"

func GetLaunchAtStartup() bool {
	key, err := registry.OpenKey(registry.CURRENT_USER, `Software\Microsoft\Windows\CurrentVersion\Run`, registry.QUERY_VALUE)
	if err != nil {
		return false
	}
	defer key.Close()
	_, _, err = key.GetStringValue(startupValueName)
	return err == nil
}

func SetLaunchAtStartup(enabled bool) (bool, error) {
	key, _, err := registry.CreateKey(registry.CURRENT_USER, `Software\Microsoft\Windows\CurrentVersion\Run`, registry.SET_VALUE)
	if err != nil {
		return false, err
	}
	defer key.Close()
	if !enabled {
		if err := key.DeleteValue(startupValueName); err != nil && err != registry.ErrNotExist {
			return false, err
		}
		return false, nil
	}
	executable, err := os.Executable()
	if err != nil {
		return false, err
	}
	if err := key.SetStringValue(startupValueName, strconv.Quote(executable)); err != nil {
		return false, err
	}
	return true, nil
}
