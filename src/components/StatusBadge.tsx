import { Badge, type BadgeVariant } from '@manacommunityapp/ui-kit';

const SUCCESS_STATUSES = new Set([
  'ACTIVE',
  'APPROVED',
  'PUBLISHED',
  'PAID',
  'VERIFIED',
  'OPEN',
  'COMPLETED',
  'ACKNOWLEDGED',
  'CERTIFIED',
  'CONFIRMED',
  'PRESENT',
  'VALID',
  'ACCEPTED',
  'OFFERED',
  'CHECKED_IN',
  'RESOLVED',
]);

const WARNING_STATUSES = new Set([
  'PENDING',
  'ON_LEAVE',
  'LATE',
  'HALF_DAY',
  'IN_PROGRESS',
  'IN_TRANSIT',
  'SHORTLISTED',
  'UNDER_REVIEW',
  'APPLIED',
  'ENROLLED',
  'EXPIRING',
  'EXPIRING_SOON',
  'PAUSED',
  'ASSIGNED',
  'DISPATCHED',
]);

const DANGER_STATUSES = new Set([
  'REJECTED',
  'EXPIRED',
  'CLOSED',
  'INCIDENT',
  'ABSENT',
  'FAILED',
  'CRITICAL',
  'HIGH',
  'TERMINATED',
  'SUSPENDED',
]);

const STITCH_BADGE_TONE: Record<BadgeVariant, string> = {
  default: 'bg-[var(--mana-neutral-container)] text-[var(--mana-on-neutral-container)]',
  primary: 'bg-[var(--mana-accent-soft)] text-[var(--primary)]',
  success: 'bg-[var(--mana-success-container)] text-[var(--mana-on-success-container)]',
  warning: 'bg-[var(--mana-warning-container)] text-[var(--mana-on-warning-container)]',
  danger: 'bg-[var(--mana-danger-container)] text-[var(--mana-on-danger-container)]',
  info: 'bg-[var(--mana-accent-soft)] text-[var(--primary)]',
  outline: 'border border-[var(--border)] text-[var(--foreground)]',
};

export function resolveStatusVariant(status: string): BadgeVariant {
  const key = status.trim().toUpperCase().replace(/[\s-]+/g, '_');
  if (SUCCESS_STATUSES.has(key)) return 'success';
  if (WARNING_STATUSES.has(key)) return 'warning';
  if (DANGER_STATUSES.has(key)) return 'danger';
  return 'default';
}

export function StatusBadge({
  status,
  label,
  variant,
  className,
}: {
  status: string;
  label?: string;
  variant?: BadgeVariant;
  className?: string;
}) {
  const resolved = variant ?? resolveStatusVariant(status);
  return (
    <Badge
      variant={resolved}
      className={[STITCH_BADGE_TONE[resolved], className].filter(Boolean).join(' ')}
    >
      {label ?? status}
    </Badge>
  );
}
