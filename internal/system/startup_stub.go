//go:build !windows

package system

func GetLaunchAtStartup() bool {
	return false
}

func SetLaunchAtStartup(enabled bool) (bool, error) {
	return false, nil
}
