# API Reference

This is a developer-facing overview of the Wails APIs exposed by the backend. The TypeScript bindings are generated under `frontend/wailsjs/go/app/App.d.ts`.

## Library

- `ListMusicFiles(): Promise<MusicFile[]>` - Scan music folders and return metadata.
- `GetCachedMusicFiles(): Promise<MusicFile[]>` - Return the persisted library cache immediately.
- `RefreshMusicFiles(): Promise<void>` - Start a background incremental scan. Emits `library:scan:snapshot` events with `{ files, done, error? }`.
- `ReadMusicFile(path: string): Promise<number[]>` - Read file data (used by the stream server).
- `GetStreamBaseURL(): Promise<string>` - Base URL for local streaming server.

## Music folders

- `GetMusicDir(): Promise<string>` - Get primary music folder.
- `GetMusicDirs(): Promise<string[]>` - Get all configured music folders.
- `SetMusicDir(path: string): Promise<string>` - Set primary music folder.
- `SetMusicDirs(paths: string[]): Promise<string[]>` - Set multiple music folders.
- `PickMusicDir(path: string): Promise<string>` - Open folder picker.

## Playback state

- `GetLastPlayed(): Promise<string>` - Get last played track path.
- `GetLastPlayedRecord(): Promise<{ path: string; playedAt: number; position: number }>` - Get the last played track, timestamp, and playback position.
- `SetLastPlayed(path: string): Promise<void>` - Persist last played track path.
- `SetPlaybackPosition(path: string, position: number): Promise<void>` - Persist playback position for the current track.
- `GetPlayerPreferences(): Promise<{ volume: number; playMode: string }>` - Get the app volume and playback mode.
- `SetPlayerPreferences(volume: number, playMode: string): Promise<{ volume: number; playMode: string }>` - Persist app volume and playback mode.
- `GetPlaybackQueue(): Promise<string[]>` - Get the persisted upcoming track paths.
- `SetPlaybackQueue(paths: string[]): Promise<string[]>` - Persist valid audio files from the configured folders. Returns the saved order, including repeated tracks. Missing files and directories are skipped.
- `GetActivePlaylist(): Promise<string>` - Get active playlist name.
- `SetActivePlaylist(name: string): Promise<void>` - Persist active playlist name.
- `GetFilters(): Promise<[string, string, string]>` - Get saved composer, album, and search filters.
- `SetFilters(composer: string, album: string, query: string): Promise<void>` - Persist filters.
- `GetPlaybackNotifications(): Promise<boolean>` - Get the track-change notification preference.
- `SetPlaybackNotifications(enabled: boolean): Promise<void>` - Enable or disable track-change notifications.

## Playlists

- `GetPlaylists(): Promise<Playlist[]>` - Get all playlists, including favorites on first launch. References to unavailable files are preserved until explicitly removed.
- `CreatePlaylist(name: string): Promise<void>` - Create a new playlist.
- `DeletePlaylist(name: string): Promise<void>` - Delete a playlist.
- `AddToPlaylist(name: string, path: string): Promise<void>` - Add track to playlist.
- `AddTracksToPlaylist(name: string, paths: string[]): Promise<string[]>` - Atomically add multiple tracks and return the paths that were added.
- `ReorderPlaylists(names: string[]): Promise<Playlist[]>` - Persist the complete custom playlist order.
- `RemoveFromPlaylist(name: string, path: string): Promise<void>` - Forget a stored playlist entry, even when its file has moved or its drive is disconnected. This does not modify or delete files.

## Theme

- `GetTheme(): Promise<string>` - Get theme mode (`light`, `dark`, `system`).
- `SetTheme(theme: string): Promise<void>` - Set theme mode.

## Windows integration

- `GetLaunchAtStartup(): Promise<boolean>` - Check whether LiteSound launches for the current Windows user at sign-in.
- `SetLaunchAtStartup(enabled: boolean): Promise<boolean>` - Enable or disable launch at sign-in.
- `SaveWindowState(): Promise<void>` - Persist the current window position, size, and maximized state.

LiteSound also registers the standard Play/Pause, Next Track, and Previous Track media keys. The existing `Ctrl+Alt+Space`, `Ctrl+Alt+Right`, and `Ctrl+Alt+Left` shortcuts remain available as fallbacks.

## Tray

- `UpdateTrayPlayback(track: string, isPlaying: boolean, playMode: string): Promise<void>` - Update tray menu labels and state.
