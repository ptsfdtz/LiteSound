import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger } from '@/components/ui/select';
import { cn } from '@/lib/utils';

type DropdownProps<T> = {
  value?: T;
  onChange: (value: T) => void;
  options: T[];
  getOptionLabel: (option: T) => string;
  buttonLabel: string;
  selectedLabel?: string;
  getOptionMeta?: (option: T) => ReactNode;
  getOptionKey?: (option: T) => string;
  className?: string;
};

export function Dropdown<T>(props: DropdownProps<T>) {
  const {
    value,
    onChange,
    options,
    getOptionLabel,
    buttonLabel,
    selectedLabel,
    getOptionMeta,
    getOptionKey,
    className,
  } = props;

  const resolveKey = (option: T) => (getOptionKey ? getOptionKey(option) : getOptionLabel(option));
  const selectedKey = value ? resolveKey(value) : undefined;
  const optionMap = useMemo(
    () => new Map(options.map((option) => [resolveKey(option), option])),
    [options, getOptionKey, getOptionLabel],
  );

  const handleChange = (next: string) => {
    const selected = optionMap.get(next);
    if (selected) {
      onChange(selected);
    }
  };

  return (
    <Select value={selectedKey} onValueChange={handleChange}>
      <SelectTrigger className={cn('min-w-[220px] justify-between', className)}>
        <ScrollingLabel label={buttonLabel} className="text-left" />
      </SelectTrigger>
      <SelectContent align="start">
        {options.map((option) => {
          const key = resolveKey(option);
          const label = getOptionLabel(option);
          const meta = getOptionMeta ? getOptionMeta(option) : undefined;
          const isSelected = selectedKey === key;
          return (
            <SelectItem key={key} value={key}>
              <span className="flex min-w-0 w-full items-center justify-between gap-2 overflow-hidden">
                <ScrollingLabel label={label} />
                {isSelected && selectedLabel ? (
                  <span className="shrink-0 text-xs text-muted-foreground">{selectedLabel}</span>
                ) : meta != undefined ? (
                  <span className="shrink-0 text-xs text-muted-foreground">{meta}</span>
                ) : null}
              </span>
            </SelectItem>
          );
        })}
      </SelectContent>
    </Select>
  );
}

function ScrollingLabel(props: { label: string; className?: string }) {
  const { label, className } = props;
  const frameRef = useRef<HTMLSpanElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const [scrollDistance, setScrollDistance] = useState(0);

  useEffect(() => {
    const measure = () => {
      const frame = frameRef.current;
      const text = textRef.current;
      if (!frame || !text) {
        return;
      }
      setScrollDistance(Math.max(0, text.scrollWidth - frame.clientWidth));
    };

    measure();

    const frame = frameRef.current;
    const text = textRef.current;
    if (!frame || !text) {
      return undefined;
    }

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }

    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    observer.observe(text);
    return () => observer.disconnect();
  }, [label]);

  const duration = Math.min(16, Math.max(5, scrollDistance / 18));
  const style = {
    '--dropdown-scroll-distance': `${scrollDistance}px`,
    '--dropdown-scroll-duration': `${duration}s`,
  } as CSSProperties;

  return (
    <span
      ref={frameRef}
      className={cn(
        'dropdown-scroll-label min-w-0 flex-1',
        scrollDistance === 0 && 'dropdown-scroll-label-static',
        className,
      )}
      style={style}
      title={label}
    >
      <span ref={textRef} className="dropdown-scroll-label-text">
        {label}
      </span>
    </span>
  );
}
