import { Dropdown } from '@/components/common/Dropdown/Dropdown';
import { Input } from '@/components/ui/input';
import { useI18n } from '@/locales';
import { AlertCircle, Check } from 'lucide-react';
import { cn } from '@/lib/utils';

type FiltersBarProps = {
  composers: string[];
  composerFilter: string;
  onComposerChange: (value: string) => void;
  albums: string[];
  albumFilter: string;
  onAlbumChange: (value: string) => void;
  trackQuery: string;
  onTrackQueryChange: (value: string) => void;
  status: string;
  isScanning: boolean;
  hasScanError: boolean;
  trackCount: number;
};

export function FiltersBar(props: FiltersBarProps) {
  const {
    composers,
    composerFilter,
    onComposerChange,
    albums,
    albumFilter,
    onAlbumChange,
    trackQuery,
    onTrackQueryChange,
    status,
    isScanning,
    hasScanError,
    trackCount,
  } = props;
  const { t } = useI18n();

  const renderFilterLabel = (value: string) => {
    if (value === 'All') return t('filters.all');
    if (value === 'Unknown') return t('filters.unknown');
    return value;
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="relative flex items-center gap-2">
        <Dropdown
          value={composerFilter}
          onChange={onComposerChange}
          options={composers}
          getOptionLabel={renderFilterLabel}
          getOptionKey={(value) => value}
          buttonLabel={`${t('filters.composer')}: ${renderFilterLabel(composerFilter)}`}
          selectedLabel={t('filters.selected')}
          className="w-[240px]"
        />
      </div>
      <div className="relative flex items-center gap-2">
        <Dropdown
          value={albumFilter}
          onChange={onAlbumChange}
          options={albums}
          getOptionLabel={renderFilterLabel}
          getOptionKey={(value) => value}
          buttonLabel={`${t('filters.album')}: ${renderFilterLabel(albumFilter)}`}
          selectedLabel={t('filters.selected')}
          className="w-[240px]"
        />
      </div>
      <div className="flex min-w-[360px] flex-1 items-center gap-3 max-[560px]:min-w-0">
        <Input
          className="min-w-[220px] flex-1"
          type="search"
          placeholder={t('filters.trackInputPlaceholder')}
          value={trackQuery}
          onChange={(event) => onTrackQueryChange(event.target.value)}
        />
        <div
          className="flex h-9 shrink-0 items-center gap-2 text-xs text-muted-foreground"
          role="status"
          aria-label={status}
          title={status}
        >
          <span
            className={cn(
              'flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border-2',
              isScanning &&
                'animate-spin border-muted-foreground/30 border-t-primary motion-reduce:animate-none',
              !isScanning && !hasScanError && 'border-primary/60 text-primary',
              hasScanError && 'border-destructive/60 text-destructive',
            )}
          >
            {!isScanning && !hasScanError && <Check className="h-3 w-3" strokeWidth={2.5} />}
            {hasScanError && <AlertCircle className="h-3 w-3" />}
          </span>
          <span className="whitespace-nowrap">
            {hasScanError
              ? t('status.scanError')
              : isScanning
                ? t('status.scanningCompact', { count: trackCount })
                : t('status.trackCount', { count: trackCount })}
          </span>
        </div>
      </div>
    </div>
  );
}
