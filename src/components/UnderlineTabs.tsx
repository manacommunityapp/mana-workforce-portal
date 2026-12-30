import type { ReactNode } from 'react';

export interface UnderlineTabItem<T extends string = string> {
  id: T;
  label: ReactNode;
  badge?: ReactNode;
}

/**
 * Horizontal underline tab switcher matching the Stitch Mana Workforce tabs pattern.
 */
export function UnderlineTabs<T extends string>({
  tabs,
  value,
  onChange,
  ariaLabel = 'Section tabs',
}: {
  tabs: readonly UnderlineTabItem<T>[];
  value: T;
  onChange: (next: T) => void;
  ariaLabel?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="flex items-center gap-6 overflow-x-auto border-b border-[var(--border)]"
    >
      {tabs.map((tab) => {
        const selected = tab.id === value;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(tab.id)}
            className={
              selected
                ? 'inline-flex items-center gap-2 whitespace-nowrap border-b-2 border-[var(--primary)] pb-3 text-sm font-semibold text-[var(--primary)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]'
                : 'inline-flex items-center gap-2 whitespace-nowrap border-b-2 border-transparent pb-3 text-sm font-medium text-[var(--muted-foreground)] transition-colors hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]'
            }
          >
            <span>{tab.label}</span>
            {tab.badge !== undefined && tab.badge !== null ? (
              <span
                className={
                  selected
                    ? 'inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--mana-accent-soft)] px-1.5 text-[11px] font-semibold tabular-nums text-[var(--primary)]'
                    : 'inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--muted)] px-1.5 text-[11px] font-semibold tabular-nums text-[var(--muted-foreground)]'
                }
              >
                {tab.badge}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
