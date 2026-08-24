import { Download, LoaderCircle } from 'lucide-react';
import { useRef } from 'react';
import type { ReleaseInfo } from '@/services/api';
import { useI18n } from '@/locales';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

type UpdateDialogProps = {
  release: ReleaseInfo | null;
  isInstalling: boolean;
  onInstall: () => void;
  onDismiss: () => void;
};

export function UpdateDialog({ release, isInstalling, onInstall, onDismiss }: UpdateDialogProps) {
  const { t } = useI18n();
  const lastRelease = useRef<ReleaseInfo | null>(release);
  if (release) lastRelease.current = release;
  const displayedRelease = release ?? lastRelease.current;

  return (
    <Dialog open={Boolean(release)} onOpenChange={(open) => !open && !isInstalling && onDismiss()}>
      <DialogContent className="w-[min(440px,calc(100vw-32px))] rounded-lg border border-border bg-card p-5 shadow-[0_20px_40px_var(--panel-glow)]">
        <DialogHeader>
          <DialogTitle>{t('update.available')}</DialogTitle>
          <DialogDescription>
            {t('update.versionChange', {
              current: displayedRelease?.currentVersion ?? '',
              latest: displayedRelease?.latestVersion ?? '',
            })}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="mt-2 gap-2 sm:gap-3">
          <Button variant="secondary" disabled={isInstalling} onClick={onDismiss}>
            {t('update.later')}
          </Button>
          <Button disabled={isInstalling} onClick={onInstall}>
            {isInstalling ? (
              <LoaderCircle className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            {isInstalling ? t('update.downloading') : t('update.install')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
