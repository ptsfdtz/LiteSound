import {
  FaAdjust,
  FaCog,
  FaCloudDownloadAlt,
  FaGlobe,
  FaMoon,
  FaPlus,
  FaSave,
  FaSun,
  FaSyncAlt,
  FaTimes,
  FaTrash,
  FaWindowMaximize,
  FaWindowMinimize,
  FaWindowRestore,
} from 'react-icons/fa';
import { useEffect, useState, type CSSProperties } from 'react';
import {
  Hide,
  WindowIsMaximised,
  WindowMaximise,
  WindowMinimise,
  WindowUnmaximise,
} from '../../../wailsjs/runtime/runtime';
import { api } from '@/services/api';
import appIcon from '@/assets/appicon.svg';
import type { ThemeMode } from '@/hooks/useTheme';
import { useI18n } from '@/locales';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';

type HeaderBarProps = {
  title: string;
  onRefresh: () => void;
  musicDir: string;
  musicDirs: string[];
  onSetMusicDirs: (paths: string[]) => void;
  theme: ThemeMode;
  onSetTheme: (theme: ThemeMode) => void;
  appVersion: string;
  isCheckingForUpdate: boolean;
  onCheckForUpdate: () => void;
};

export function HeaderBar(props: HeaderBarProps) {
  const {
    title,
    onRefresh,
    musicDir,
    musicDirs,
    onSetMusicDirs,
    theme,
    onSetTheme,
    appVersion,
    isCheckingForUpdate,
    onCheckForUpdate,
  } = props;
  const { locale, setLocale, t } = useI18n();
  const [isMaximised, setIsMaximised] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [dirValue, setDirValue] = useState(musicDir);
  const [dirs, setDirs] = useState<string[]>(musicDirs);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [launchAtStartup, setLaunchAtStartup] = useState(false);
  const [playbackNotifications, setPlaybackNotifications] = useState(false);

  useEffect(() => {
    let mounted = true;
    const syncState = async () => {
      try {
        const maxed = await WindowIsMaximised();
        if (mounted) {
          setIsMaximised(maxed);
        }
      } catch {
        if (mounted) {
          setIsMaximised(false);
        }
      }
    };
    void syncState();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    void Promise.all([api.getLaunchAtStartup(), api.getPlaybackNotifications()]).then(
      ([startupEnabled, notificationsEnabled]) => {
        if (!mounted) return;
        setLaunchAtStartup(startupEnabled);
        setPlaybackNotifications(notificationsEnabled);
      },
    );
    let resizeTimer: number | undefined;
    const handleResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => void api.saveWindowState(), 400);
    };
    window.addEventListener('resize', handleResize);
    return () => {
      mounted = false;
      window.removeEventListener('resize', handleResize);
      window.clearTimeout(resizeTimer);
    };
  }, []);

  const toggleMaximise = async () => {
    try {
      const maxed = await WindowIsMaximised();
      if (maxed) {
        await WindowUnmaximise();
        setIsMaximised(false);
      } else {
        await WindowMaximise();
        setIsMaximised(true);
      }
    } catch {
      // Ignore errors from window control
    }
  };

  const handleMinimise = async () => {
    try {
      await WindowMinimise();
    } catch {
      // Ignore errors from window control
    }
  };

  const handleClose = async () => {
    try {
      await api.saveWindowState();
      await Hide();
    } catch {
      // Ignore errors from window control
    }
  };

  const handleLaunchAtStartupChange = async (checked: boolean) => {
    const previous = launchAtStartup;
    setLaunchAtStartup(checked);
    try {
      setLaunchAtStartup(await api.setLaunchAtStartup(checked));
    } catch {
      setLaunchAtStartup(previous);
    }
  };

  const handlePlaybackNotificationsChange = async (checked: boolean) => {
    const previous = playbackNotifications;
    setPlaybackNotifications(checked);
    try {
      await api.setPlaybackNotifications(checked);
    } catch {
      setPlaybackNotifications(previous);
    }
  };

  const openSettings = () => {
    setDirValue(musicDir);
    setDirs(musicDirs);
    setIsSettingsOpen(true);
  };

  const addDir = (path: string) => {
    const trimmed = path.trim();
    if (!trimmed) {
      return;
    }
    setDirs((prev) => {
      if (prev.some((dir) => dir === trimmed)) {
        return prev;
      }
      return [...prev, trimmed];
    });
  };

  const handlePickDir = async () => {
    try {
      const fallback = dirs[dirs.length - 1] || dirValue || musicDir;
      const picked = await api.pickMusicDir(fallback);
      if (picked) {
        addDir(picked);
        setDirValue('');
      }
    } catch {
      // Ignore dialog errors
    }
  };

  const handleSave = () => {
    const pending = dirValue.trim();
    const combined = pending ? [...dirs, pending] : dirs;
    const cleaned = combined.map((dir) => dir.trim()).filter(Boolean);
    onSetMusicDirs(cleaned);
    setIsSettingsOpen(false);
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await Promise.resolve(onRefresh());
    } finally {
      setTimeout(() => setIsRefreshing(false), 600);
    }
  };

  const handleReset = () => {
    onSetMusicDirs([]);
    setIsSettingsOpen(false);
  };

  return (
    <header
      className="flex min-h-[48px] items-center justify-between gap-4"
      style={{ '--wails-draggable': 'drag' } as CSSProperties}
    >
      <div className="flex items-center gap-3">
        <span
          className="h-8 w-8 bg-[var(--app-text)]"
          role="img"
          aria-label={t('app.logo')}
          style={{
            maskImage: `url(${appIcon})`,
            WebkitMaskImage: `url(${appIcon})`,
            maskRepeat: 'no-repeat',
            WebkitMaskRepeat: 'no-repeat',
            maskSize: 'contain',
            WebkitMaskSize: 'contain',
            maskPosition: 'center',
            WebkitMaskPosition: 'center',
          }}
        />
        <h1 className="mb-[3px] text-[28px] tracking-[0.5px]">{title}</h1>
      </div>
      <div
        className="flex items-center gap-3"
        style={{ '--wails-draggable': 'no-drag' } as CSSProperties}
      >
        <Button
          variant="secondary"
          size="icon"
          className="h-9 w-9 rounded-[10px]"
          aria-label={t('settings.title')}
          title={t('settings.title')}
          onClick={openSettings}
        >
          <FaCog />
        </Button>
        <div
          className="inline-flex items-center gap-2"
          style={{ '--wails-draggable': 'no-drag' } as CSSProperties}
        >
          <Button
            variant="secondary"
            size="icon"
            className="h-9 w-9 rounded-[10px]"
            onClick={handleMinimise}
            aria-label={t('window.minimise')}
          >
            <FaWindowMinimize />
          </Button>
          <Button
            variant="secondary"
            size="icon"
            className="h-9 w-9 rounded-[10px]"
            onClick={toggleMaximise}
            aria-label={t('window.maximise')}
          >
            {isMaximised ? <FaWindowRestore /> : <FaWindowMaximize />}
          </Button>
          <Button
            variant="secondary"
            size="icon"
            className="h-9 w-9 rounded-[10px]"
            onClick={handleClose}
            aria-label={t('window.close')}
          >
            <FaTimes />
          </Button>
        </div>
      </div>

      <Dialog open={isSettingsOpen} onOpenChange={setIsSettingsOpen}>
        <DialogContent className="max-h-[calc(100vh-32px)] w-[min(560px,calc(100vw-32px))] max-w-[calc(100vw-32px)] overflow-y-auto rounded-lg border border-border bg-card p-5 shadow-[0_20px_40px_var(--panel-glow)]">
          <DialogHeader>
            <DialogTitle>{t('settings.title')}</DialogTitle>
          </DialogHeader>
          <div className="flex min-w-0 flex-col gap-4">
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-4">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <FaAdjust /> {t('settings.theme')}
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="icon"
                    className={cn(
                      'h-9 w-9 rounded-[10px]',
                      theme === 'system' && 'border-primary text-primary',
                    )}
                    onClick={() => onSetTheme('system')}
                    aria-label={t('settings.themeSystem')}
                    title={t('settings.themeSystem')}
                  >
                    <FaAdjust />
                  </Button>
                  <Button
                    variant="secondary"
                    size="icon"
                    className={cn(
                      'h-9 w-9 rounded-[10px]',
                      theme === 'light' && 'border-primary text-primary',
                    )}
                    onClick={() => onSetTheme('light')}
                    aria-label={t('settings.themeLight')}
                    title={t('settings.themeLight')}
                  >
                    <FaSun />
                  </Button>
                  <Button
                    variant="secondary"
                    size="icon"
                    className={cn(
                      'h-9 w-9 rounded-[10px]',
                      theme === 'dark' && 'border-primary text-primary',
                    )}
                    onClick={() => onSetTheme('dark')}
                    aria-label={t('settings.themeDark')}
                    title={t('settings.themeDark')}
                  >
                    <FaMoon />
                  </Button>
                </div>
              </div>
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <FaGlobe /> {t('settings.language')}
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    className={cn(
                      'rounded-[10px] px-3',
                      locale === 'zh-CN' && 'border-primary text-primary',
                    )}
                    onClick={() => setLocale('zh-CN')}
                    aria-label={t('settings.langZh')}
                    title={t('settings.langZh')}
                  >
                    {t('settings.langZh')}
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    className={cn(
                      'rounded-[10px] px-3',
                      locale === 'en' && 'border-primary text-primary',
                    )}
                    onClick={() => setLocale('en')}
                    aria-label={t('settings.langEn')}
                    title={t('settings.langEn')}
                  >
                    {t('settings.langEn')}
                  </Button>
                </div>
              </div>
            </div>
            <label className="flex h-9 cursor-pointer items-center gap-2 text-sm">
              <Checkbox
                checked={launchAtStartup}
                onCheckedChange={(checked) => handleLaunchAtStartupChange(checked === true)}
                aria-label={t('settings.launchAtStartup')}
              />
              <span>{t('settings.launchAtStartup')}</span>
            </label>
            <label className="flex h-9 cursor-pointer items-center gap-2 text-sm">
              <Checkbox
                checked={playbackNotifications}
                onCheckedChange={(checked) => handlePlaybackNotificationsChange(checked === true)}
                aria-label={t('settings.playbackNotifications')}
              />
              <span>{t('settings.playbackNotifications')}</span>
            </label>
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <Input
                className="min-w-[220px] flex-1 max-[420px]:min-w-0"
                value={dirValue}
                onChange={(event) => setDirValue(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter') {
                    return;
                  }
                  event.preventDefault();
                  addDir(dirValue);
                  setDirValue('');
                }}
                placeholder={t('settings.musicFolderPlaceholder')}
              />
              <Button
                variant="secondary"
                size="icon"
                className="h-9 w-9 rounded-[10px]"
                onClick={handlePickDir}
                aria-label={t('settings.addFolder')}
                title={t('settings.addFolder')}
              >
                <FaPlus />
              </Button>
            </div>
            <div className="flex max-h-40 min-w-0 flex-col gap-2 overflow-y-auto overflow-x-hidden">
              {dirs.map((dir) => (
                <div key={dir} className="flex min-w-0 items-center justify-between gap-2">
                  <span className="min-w-0 flex-1 break-all rounded-md border border-border px-3 py-2 text-xs text-muted-foreground">
                    {dir}
                  </span>
                  <Button
                    variant="secondary"
                    size="icon"
                    className="h-8 w-8 shrink-0 rounded-[10px]"
                    onClick={() => setDirs((prev) => prev.filter((item) => item !== dir))}
                    aria-label={t('settings.removeFolder')}
                    title={t('settings.removeFolder')}
                  >
                    <FaTrash />
                  </Button>
                </div>
              ))}
              {!dirs.length && (
                <div className="text-xs text-muted-foreground">{t('settings.usingDefault')}</div>
              )}
            </div>
            <div className="text-xs text-muted-foreground">
              {t('settings.supportedFormats')}: MP3, FLAC, WAV, OGG, M4A, AAC
            </div>
            <div className="flex min-w-0 items-center justify-between gap-3 border-t border-border pt-4">
              <div className="min-w-0 text-sm">
                <span className="text-muted-foreground">{t('update.currentVersion')}</span>{' '}
                <span className="font-medium">{appVersion}</span>
              </div>
              <Button
                variant="secondary"
                className="shrink-0"
                disabled={isCheckingForUpdate}
                onClick={onCheckForUpdate}
              >
                <FaCloudDownloadAlt />
                {isCheckingForUpdate ? t('update.checking') : t('update.check')}
              </Button>
            </div>
            <div className="flex items-center justify-between gap-2">
              <Button
                variant="secondary"
                size="icon"
                className="h-9 w-9 rounded-[10px]"
                onClick={handleRefresh}
                aria-label={t('settings.refresh')}
                title={t('settings.refresh')}
              >
                <FaSyncAlt className={cn(isRefreshing && 'animate-spin')} />
              </Button>
              <div className="flex items-center gap-2">
                <Button variant="secondary" onClick={handleReset}>
                  {t('settings.useDefault')}
                </Button>
                <Button
                  variant="secondary"
                  size="icon"
                  className="h-9 w-9 rounded-[10px]"
                  onClick={handleSave}
                  aria-label={t('settings.save')}
                  title={t('settings.save')}
                >
                  <FaSave />
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </header>
  );
}
