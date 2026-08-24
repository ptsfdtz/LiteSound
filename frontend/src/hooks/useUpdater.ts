import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { api, type ReleaseInfo } from '@/services/api';
import { useI18n } from '@/locales';

export function useUpdater() {
  const { t } = useI18n();
  const [appVersion, setAppVersion] = useState('dev');
  const [release, setRelease] = useState<ReleaseInfo | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [isInstalling, setIsInstalling] = useState(false);
  const startupChecked = useRef(false);

  const checkForUpdate = useCallback(
    async (manual = false) => {
      if (isChecking) return;
      setIsChecking(true);
      try {
        const info = await api.checkForUpdate();
        if (info.hasUpdate) {
          setRelease(info);
        } else if (manual) {
          toast.success(t('update.upToDate'));
        }
      } catch {
        if (manual) toast.error(t('update.checkFailed'));
      } finally {
        setIsChecking(false);
      }
    },
    [isChecking, t],
  );

  useEffect(() => {
    void api
      .getAppVersion()
      .then(setAppVersion)
      .catch(() => undefined);
    if (!startupChecked.current) {
      startupChecked.current = true;
      const timer = window.setTimeout(() => void checkForUpdate(false), 2500);
      return () => window.clearTimeout(timer);
    }
  }, [checkForUpdate]);

  const installUpdate = useCallback(async () => {
    if (isInstalling) return;
    setIsInstalling(true);
    try {
      await api.installUpdate();
    } catch {
      toast.error(t('update.installFailed'));
      setIsInstalling(false);
    }
  }, [isInstalling, t]);

  return {
    appVersion,
    release,
    isChecking,
    isInstalling,
    checkForUpdate,
    installUpdate,
    dismissUpdate: () => setRelease(null),
  };
}
