//go:build windows

package system

import (
	"context"
	"fmt"
	"runtime"
	"sync"
	"unsafe"

	wailsruntime "github.com/wailsapp/wails/v2/pkg/runtime"
	"golang.org/x/sys/windows"
)

const (
	hotkeyPlayPause  = 1
	hotkeyNext       = 2
	hotkeyPrev       = 3
	hotkeyMediaPlay  = 4
	hotkeyMediaNext  = 5
	hotkeyMediaPrev  = 6
	hotkeyVolumeUp   = 7
	hotkeyVolumeDown = 8
	hotkeyShowWindow = 9
)

const (
	modAlt           = 0x0001
	vkSpace          = 0x20
	vkLeft           = 0x25
	vkUp             = 0x26
	vkRight          = 0x27
	vkDown           = 0x28
	vkL              = 0x4C
	vkMediaNext      = 0xB0
	vkMediaPrev      = 0xB1
	vkMediaPlayPause = 0xB3
	wmHotkey         = 0x0312
	wmQuit           = 0x0012
)

var (
	user32                = windows.NewLazySystemDLL("user32.dll")
	procRegisterHotKey    = user32.NewProc("RegisterHotKey")
	procUnregisterHotKey  = user32.NewProc("UnregisterHotKey")
	procPostThreadMessage = user32.NewProc("PostThreadMessageW")
	procGetMessage        = user32.NewProc("GetMessageW")
)

var (
	hotkeyOnce     sync.Once
	hotkeyThreadID uint32
)

func StartHotkeys(ctx context.Context) {
	hotkeyOnce.Do(func() {
		go runHotkeys(ctx)
	})
}

func StopHotkeys() {
	if hotkeyThreadID != 0 {
		_, _, _ = procPostThreadMessage.Call(uintptr(hotkeyThreadID), uintptr(wmQuit), 0, 0)
	}
}

func runHotkeys(ctx context.Context) {
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	hotkeyThreadID = windows.GetCurrentThreadId()

	registered := registerHotkeys(ctx)
	if len(registered) == 0 {
		return
	}
	defer unregisterHotkeys(registered)

	var msg struct {
		HWnd    uintptr
		Message uint32
		WParam  uintptr
		LParam  uintptr
		Time    uint32
		Pt      struct {
			X int32
			Y int32
		}
	}
	for {
		ret, _, _ := procGetMessage.Call(uintptr(unsafe.Pointer(&msg)), 0, 0, 0)
		if int32(ret) == 0 || int32(ret) == -1 {
			return
		}
		if msg.Message != wmHotkey {
			continue
		}
		switch msg.WParam {
		case hotkeyPlayPause:
			wailsruntime.EventsEmit(ctx, "hotkey:playpause")
		case hotkeyNext:
			wailsruntime.EventsEmit(ctx, "hotkey:next")
		case hotkeyPrev:
			wailsruntime.EventsEmit(ctx, "hotkey:prev")
		case hotkeyMediaPlay:
			wailsruntime.EventsEmit(ctx, "hotkey:playpause")
		case hotkeyMediaNext:
			wailsruntime.EventsEmit(ctx, "hotkey:next")
		case hotkeyMediaPrev:
			wailsruntime.EventsEmit(ctx, "hotkey:prev")
		case hotkeyVolumeUp:
			wailsruntime.EventsEmit(ctx, "hotkey:volumeup")
		case hotkeyVolumeDown:
			wailsruntime.EventsEmit(ctx, "hotkey:volumedown")
		case hotkeyShowWindow:
			wailsruntime.Show(ctx)
			wailsruntime.WindowUnminimise(ctx)
		}
	}
}

func registerHotkeys(ctx context.Context) []int {
	bindings := []struct {
		id   int
		mod  uint
		key  uint
		name string
	}{
		{hotkeyPlayPause, modAlt, vkSpace, "Alt+Space"},
		{hotkeyNext, modAlt, vkRight, "Alt+Right"},
		{hotkeyPrev, modAlt, vkLeft, "Alt+Left"},
		{hotkeyVolumeUp, modAlt, vkUp, "Alt+Up"},
		{hotkeyVolumeDown, modAlt, vkDown, "Alt+Down"},
		{hotkeyShowWindow, modAlt, vkL, "Alt+L"},
		{hotkeyMediaPlay, 0, vkMediaPlayPause, "MediaPlayPause"},
		{hotkeyMediaNext, 0, vkMediaNext, "MediaNext"},
		{hotkeyMediaPrev, 0, vkMediaPrev, "MediaPrevious"},
	}

	registered := make([]int, 0, len(bindings))
	for _, binding := range bindings {
		if err := registerHotKey(binding.id, binding.mod, binding.key); err != nil {
			wailsruntime.LogWarningf(ctx, "Unable to register global hotkey %s: %v", binding.name, err)
			continue
		}
		registered = append(registered, binding.id)
	}
	return registered
}

func unregisterHotkeys(registered []int) {
	for _, id := range registered {
		unregisterHotKey(id)
	}
}

func registerHotKey(id int, mod uint, vk uint) error {
	ret, _, callErr := procRegisterHotKey.Call(0, uintptr(id), uintptr(mod), uintptr(vk))
	if ret == 0 {
		return fmt.Errorf("RegisterHotKey failed: %w", callErr)
	}
	return nil
}

func unregisterHotKey(id int) {
	_, _, _ = procUnregisterHotKey.Call(0, uintptr(id))
}
