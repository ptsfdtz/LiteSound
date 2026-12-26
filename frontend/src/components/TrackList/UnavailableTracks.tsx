import { useState } from 'react';
import { FileQuestion } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { useI18n } from '@/locales';

type Props = {
  paths: string[];
  onRemove: (path: string) => Promise<void>;
};

export function UnavailableTracks({ paths, onRemove }: Props) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const label = t('track.unavailable', { count: paths.length });

  const remove = async (path: string) => {
    if (busy) return;
    setBusy(true);
    try {
      await onRemove(path);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" className="shrink-0 justify-start gap-2">
          <FileQuestion className="h-4 w-4" aria-hidden />
          {label}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{label}</DialogTitle>
          <DialogDescription>{t('track.unavailableHint')}</DialogDescription>
        </DialogHeader>
        <ul className="max-h-[50vh] overflow-y-auto divide-y divide-border">
          {paths.map((path) => (
            <li key={path} className="flex items-center gap-3 py-2">
              <span className="min-w-0 flex-1 break-all text-sm">{path}</span>
              <Button
                variant="outline"
                size="sm"
                disabled={busy}
                className="shrink-0"
                aria-label={t('track.removeReference') + ' ' + path}
                onClick={() => void remove(path)}
              >
                {t('track.removeReference')}
              </Button>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
