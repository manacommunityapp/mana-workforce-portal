import { useEffect, useState, type ReactNode } from 'react';
import type { HrAttendanceRecord, HrDashboardData, HrLeaveBalance, HrOrganizationSummary } from '@manacommunityapp/types';
import { Button, Card, CardContent, CardFooter, CardHeader, CardTitle, NotificationBanner, PageHeader, Spinner, StatCard } from '@manacommunityapp/ui-kit';
import { workforceApi } from './lib/api';
import { LoadProblemsBanner } from './lib/LoadProblemsBanner';
import { NO_PROBLEMS, trackLoads } from './lib/loadProblems';
import { localDate } from './lib/dates';
import {
  ArrowRightIcon,
  BadgeIcon,
  BuildingIcon,
  ClockIcon,
  ForecastIcon,
  HubIcon,
  LoginIcon,
  LogoutIcon,
  PendingActionsIcon,
  ShieldCheckIcon,
  StorefrontIcon,
  SwapIcon,
  UsersIcon,
} from './components/Icons';
import { StatusBadge } from './components/StatusBadge';

interface ModuleLink {
  href: string;
  title: string;
  description: string;
  icon: ReactNode;
  managerOnly?: boolean;
}

const WORKFORCE_MODULES: readonly ModuleLink[] = [
  {
    href: '/skill-passport',
    title: 'Skill Passport',
    description: 'Manage verified skills, certifications, and portable work history.',
    icon: <BadgeIcon size={18} />,
  },
  {
    href: '/workforce-pool',
    title: 'Workforce Pool',
    description: 'Cross-community shift marketplace and temporary staffing pool.',
    icon: <ClockIcon size={18} />,
  },
  {
    href: '/job-board',
    title: 'Job Board',
    description: 'Discover roles across Mana businesses and manage hiring pipelines.',
    icon: <StorefrontIcon size={18} />,
  },
  {
    href: '/duty-handover',
    title: 'Duty Handover',
    description: 'Shift handovers, incident notes, and operational task sign-offs.',
    icon: <SwapIcon size={18} />,
  },
  {
    href: '/integrations',
    title: 'Integrations',
    description: 'Dispatch and payout rules for Mana Fresh, Home Services, and Sports.',
    icon: <HubIcon size={18} />,
    managerOnly: true,
  },
  {
    href: '/forecasting',
    title: 'Forecasting',
    description: 'Rolling demand projections, staffing gaps, and weekly snapshots.',
    icon: <ForecastIcon size={18} />,
    managerOnly: true,
  },
];

function formatPunchTime(value?: string | null): string {
  if (!value) return '—';
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function OverviewPage({
  orgId,
  organizations,
  isManager,
  onNavigate,
}: {
  orgId: number | null;
  organizations: HrOrganizationSummary[];
  isManager: boolean;
  onNavigate: (href: string) => void;
}) {
  const [dashboard, setDashboard] = useState<HrDashboardData | null>(null);
  const [balances, setBalances] = useState<HrLeaveBalance[]>([]);
  const [todayRecord, setTodayRecord] = useState<HrAttendanceRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [problems, setProblems] = useState(NO_PROBLEMS);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  async function loadOverview(targetOrgId: number) {
    setLoading(true);
    try {
      const loads = trackLoads();
      const today = localDate();
      const [balRes, attRes, dashRes] = await Promise.all([
        loads.load('leave balances', workforceApi.getLeaveBalance(targetOrgId), []),
        loads.load('your attendance', workforceApi.getMyAttendance(targetOrgId, today, today), []),
        isManager ? loads.load('the dashboard figures', workforceApi.getDashboard(targetOrgId), null) : Promise.resolve(null),
      ]);
      setBalances(balRes);
      setTodayRecord(attRes[0] ?? null);
      setDashboard(dashRes);
      setProblems(loads.problems());
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (orgId) void loadOverview(orgId);
  }, [orgId, isManager]);

  async function handlePunch(type: 'in' | 'out') {
    if (!orgId) return;
    setBusy(true);
    setMessage(null);
    try {
      const updated = type === 'in'
        ? await workforceApi.checkIn(orgId, { source: 'WEB' })
        : await workforceApi.checkOut(orgId, { source: 'WEB' });
      setTodayRecord(updated);
      setMessage({ kind: 'success', text: type === 'in' ? 'Checked in successfully. Attendance log updated.' : 'Checked out successfully. Attendance log updated.' });
    } catch (cause) {
      setMessage({ kind: 'error', text: cause instanceof Error ? cause.message : 'Attendance punch failed.' });
    } finally {
      setBusy(false);
    }
  }

  if (!orgId) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Mana Workforce Overview"
          description="Your central entry point for HR administration, attendance self-service, and Workforce 360."
        />
        <Card>
          <CardContent className="flex flex-col items-start gap-4 p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--mana-warning-container)] text-[var(--mana-on-warning-container)]">
              <BuildingIcon size={18} />
            </div>
            <div className="space-y-1">
              <h2 className="font-heading text-base font-bold text-[var(--foreground)]">No organisation linked</h2>
              <p className="max-w-prose text-sm text-[var(--muted-foreground)]">
                {organizations.length === 0
                  ? 'Your account is not currently linked to an active employer workspace. Manage your Skill Passport or explore open roles across the Mana network.'
                  : 'Select an organisation from the header to view HR metrics and attendance controls.'}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button leftIcon={<StorefrontIcon size={16} />} onClick={() => onNavigate('/job-board')}>
                Browse Community Job Board
              </Button>
              <Button variant="outline" leftIcon={<BadgeIcon size={16} />} onClick={() => onNavigate('/skill-passport')}>
                Open Skill Passport
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const attendanceUnknown = problems.failed.has('your attendance');
  const isCheckedIn = Boolean(todayRecord?.firstCheckIn) && !todayRecord?.lastCheckOut;
  const attendanceStatusLabel = todayRecord
    ? isCheckedIn
      ? 'Checked In'
      : todayRecord.lastCheckOut
        ? 'Checked Out'
        : todayRecord.attendanceStatus
    : attendanceUnknown
      ? 'Unavailable'
      : 'Not Checked In';
  const attendanceStatusVariant = isCheckedIn ? 'success' : todayRecord?.lastCheckOut ? 'default' : 'warning';

  const visibleModules = WORKFORCE_MODULES.filter((mod) => !mod.managerOnly || isManager);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mana Workforce Overview"
        description="Your central entry point for HR administration, attendance self-service, and Workforce 360."
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              leftIcon={<LoginIcon size={16} />}
              onClick={() => void handlePunch('in')}
              disabled={busy || loading || attendanceUnknown || isCheckedIn}
            >
              Check In
            </Button>
            <Button
              variant="outline"
              leftIcon={<LogoutIcon size={16} />}
              onClick={() => void handlePunch('out')}
              disabled={busy || loading || attendanceUnknown || !isCheckedIn}
            >
              Check Out
            </Button>
          </div>
        }
      />

      {message ? (
        <NotificationBanner variant={message.kind} onDismiss={() => setMessage(null)}>
          {message.text}
        </NotificationBanner>
      ) : null}
      {loading ? null : <LoadProblemsBanner problems={problems} onRetry={() => void loadOverview(orgId)} />}

      {loading ? <Spinner label="Loading workforce metrics" /> : null}

      {isManager && dashboard ? (
        <section aria-label="Key workforce metrics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Total Employees"
            value={<span className="font-mono-num">{dashboard.totalEmployees}</span>}
            helper="Registered roster"
            icon={<UsersIcon size={18} />}
          />
          <StatCard
            label="Active Employees"
            value={<span className="font-mono-num">{dashboard.activeEmployees}</span>}
            helper={
              dashboard.totalEmployees > 0
                ? `${Math.round((dashboard.activeEmployees / dashboard.totalEmployees) * 100)}% active roster`
                : 'Active status'
            }
            icon={<ShieldCheckIcon size={18} />}
          />
          <StatCard
            label="Present Today"
            value={<span className="font-mono-num">{dashboard.presentToday ?? 0}</span>}
            helper="Checked-in workforce"
            icon={<ClockIcon size={18} />}
          />
          <StatCard
            label="Pending Leave Approvals"
            value={<span className="font-mono-num">{dashboard.pendingLeaveRequests ?? 0}</span>}
            helper="Awaiting manager review"
            icon={<PendingActionsIcon size={18} />}
          />
        </section>
      ) : null}

      <section className="grid gap-4 lg:grid-cols-2">
        <Card className="flex flex-col justify-between">
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div className="space-y-1">
              <CardTitle>Today&apos;s Attendance</CardTitle>
              <p className="text-xs text-[var(--muted-foreground)]">
                {new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' })}
              </p>
            </div>
            <StatusBadge status={attendanceStatusLabel} label={attendanceStatusLabel} variant={attendanceStatusVariant} />
          </CardHeader>
          <CardContent className="space-y-3">
            {attendanceUnknown ? (
              <p className="text-sm text-[var(--muted-foreground)]">Today&apos;s attendance could not be loaded.</p>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-[var(--border)] bg-[var(--muted)] p-3">
                  <p className="text-xs font-medium text-[var(--muted-foreground)]">First Check-In</p>
                  <p className="font-mono-num mt-1 text-sm font-semibold text-[var(--foreground)]">
                    {formatPunchTime(todayRecord?.firstCheckIn)}
                  </p>
                </div>
                <div className="rounded-lg border border-[var(--border)] bg-[var(--muted)] p-3">
                  <p className="text-xs font-medium text-[var(--muted-foreground)]">Last Check-Out</p>
                  <p className="font-mono-num mt-1 text-sm font-semibold text-[var(--foreground)]">
                    {formatPunchTime(todayRecord?.lastCheckOut)}
                  </p>
                </div>
              </div>
            )}
          </CardContent>
          <CardFooter className="flex-wrap gap-4">
            <button
              type="button"
              onClick={() => onNavigate('/directory')}
              className="text-xs font-semibold text-[var(--primary)] hover:underline"
            >
              Attendance &amp; Leaves
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/duty-handover')}
              className="text-xs font-semibold text-[var(--primary)] hover:underline"
            >
              Duty Handover
            </button>
          </CardFooter>
        </Card>

        <Card>
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div className="space-y-1">
              <CardTitle>Leave Balances</CardTitle>
              <p className="text-xs text-[var(--muted-foreground)]">Current entitlement summary</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/directory')}
              className="text-xs font-semibold text-[var(--primary)] hover:underline"
            >
              Apply Leave
            </button>
          </CardHeader>
          <CardContent>
            {balances.length === 0 ? (
              <p className="text-sm text-[var(--muted-foreground)]">
                {problems.failed.has('leave balances') ? 'Leave balances could not be loaded.' : 'No leave policies assigned yet.'}
              </p>
            ) : (
              <div className="divide-y divide-[var(--border)]">
                {balances.map((b) => (
                  <div key={b.leaveTypeName} className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0">
                    <span className="text-sm text-[var(--foreground)]">{b.leaveTypeName}</span>
                    <span className="font-mono-num text-sm font-semibold text-[var(--foreground)]">
                      {b.remainingBalance} / {b.totalBalance} days
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-heading text-lg font-bold text-[var(--foreground)]">Mana Workforce 360 Modules</h2>
          <span className="text-xs font-medium text-[var(--muted-foreground)]">Connected ecosystem tools</span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleModules.map((mod) => (
            <button
              key={mod.href}
              type="button"
              onClick={() => onNavigate(mod.href)}
              className="card-hover-lift group flex flex-col gap-2 rounded-xl border border-[var(--border)] bg-[var(--card)] p-5 text-left shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-heading text-sm font-semibold text-[var(--foreground)]">
                  <span className="text-[var(--primary)]">{mod.icon}</span>
                  <span>{mod.title}</span>
                </span>
                <ArrowRightIcon
                  size={15}
                  className="text-[var(--muted-foreground)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--primary)]"
                />
              </div>
              <p className="text-xs leading-relaxed text-[var(--muted-foreground)]">{mod.description}</p>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
