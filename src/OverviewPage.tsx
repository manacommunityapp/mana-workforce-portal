import { useEffect, useState } from 'react';
import type { HrAttendanceRecord, HrDashboardData, HrLeaveBalance, HrOrganizationSummary } from '@manacommunityapp/types';
import { Button, Card, CardContent, EmptyState, NotificationBanner, PageHeader, Spinner, StatCard } from '@manacommunityapp/ui-kit';
import { workforceApi } from './lib/api';
import { LoadProblemsBanner } from './lib/LoadProblemsBanner';
import { NO_PROBLEMS, trackLoads } from './lib/loadProblems';
import { localDate } from './lib/dates';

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
      setMessage({ kind: 'success', text: type === 'in' ? 'Checked in successfully.' : 'Checked out successfully.' });
    } catch (cause) {
      setMessage({ kind: 'error', text: cause instanceof Error ? cause.message : 'Attendance punch failed.' });
    } finally {
      setBusy(false);
    }
  }

  if (!orgId) {
    return (
      <EmptyState
        title="No active HRM organisation"
        description={organizations.length === 0 ? 'Your account is not linked to an employer organisation yet. You can still manage your Skill Passport and browse the Community Job Board.' : 'Select an organisation from the header to view HR metrics.'}
        action={<Button onClick={() => onNavigate('/job-board')}>Browse Job Board</Button>}
      />
    );
  }

  const attendanceUnknown = problems.failed.has('your attendance');
  const isCheckedIn = Boolean(todayRecord?.firstCheckIn) && !todayRecord?.lastCheckOut;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mana Workforce Overview"
        description="Unified HR administration, self-service attendance, and Mana Workforce 360 operations."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => void handlePunch('in')} disabled={busy || loading || attendanceUnknown || isCheckedIn}>Check In</Button>
            <Button variant="outline" onClick={() => void handlePunch('out')} disabled={busy || loading || attendanceUnknown || !isCheckedIn}>Check Out</Button>
          </div>
        }
      />

      {message ? <NotificationBanner variant={message.kind}>{message.text}</NotificationBanner> : null}
      {loading ? null : <LoadProblemsBanner problems={problems} onRetry={() => void loadOverview(orgId)} />}

      {loading ? <Spinner label="Loading workforce metrics" /> : null}

      {isManager && dashboard ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Total Employees" value={dashboard.totalEmployees} />
          <StatCard label="Active Employees" value={dashboard.activeEmployees} />
          <StatCard label="Present Today" value={dashboard.presentToday ?? 0} />
          <StatCard label="Pending Leave Approvals" value={dashboard.pendingLeaveRequests ?? 0} />
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardContent className="space-y-3 p-5">
            <h2 className="text-base font-semibold">Today&apos;s Attendance</h2>
            <p className="text-sm text-[var(--muted-foreground)]">
              {todayRecord
                ? `Status: ${todayRecord.attendanceStatus} · First check-in: ${todayRecord.firstCheckIn ? new Date(todayRecord.firstCheckIn).toLocaleTimeString() : '—'} · Last check-out: ${todayRecord.lastCheckOut ? new Date(todayRecord.lastCheckOut).toLocaleTimeString() : '—'}`
                : attendanceUnknown ? 'Today’s attendance could not be loaded.' : 'No attendance punch recorded today.'}
            </p>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => onNavigate('/directory')}>Attendance & Leaves</Button>
              <Button size="sm" variant="outline" onClick={() => onNavigate('/duty-handover')}>Duty Handover</Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-3 p-5">
            <h2 className="text-base font-semibold">Leave Balances</h2>
            {balances.length === 0 ? (
              <p className="text-sm text-[var(--muted-foreground)]">{problems.failed.has('leave balances') ? 'Leave balances could not be loaded.' : 'No leave policies assigned yet.'}</p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-3">
                {balances.map((b) => (
                  <div key={b.leaveTypeName} className="rounded-lg border border-[var(--border)] p-3">
                    <div className="text-xs text-[var(--muted-foreground)]">{b.leaveTypeName}</div>
                    <div className="mt-1 text-lg font-semibold">{b.remainingBalance} / {b.totalBalance}</div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="space-y-3 p-5">
          <h2 className="text-base font-semibold">Mana Workforce 360 Modules</h2>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => onNavigate('/skill-passport')}>Skill Passport</Button>
            <Button size="sm" variant="outline" onClick={() => onNavigate('/workforce-pool')}>Workforce Pool</Button>
            <Button size="sm" variant="outline" onClick={() => onNavigate('/job-board')}>Job Board</Button>
            <Button size="sm" variant="outline" onClick={() => onNavigate('/duty-handover')}>Duty Handover</Button>
            {isManager ? (
              <>
                <Button size="sm" variant="outline" onClick={() => onNavigate('/integrations')}>Module Integrations</Button>
                <Button size="sm" variant="outline" onClick={() => onNavigate('/forecasting')}>Workforce Forecasting</Button>
              </>
            ) : null}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
