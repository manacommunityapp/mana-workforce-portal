import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { createPortalModulesApi, type PortalRecord } from '@manacommunityapp/api-sdk';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, DataTable, EmptyState, FormField, Input, NotificationBanner, PageHeader, Spinner, StatCard } from '@manacommunityapp/ui-kit';
import { api } from './lib/api';
import { localMonth } from './lib/dates';
import { findLoadProblems, NO_PROBLEMS, type LoadProblems } from './lib/loadProblems';
import { LoadProblemsBanner } from './lib/LoadProblemsBanner';
import { AlertTriangleIcon, BuildingIcon, PaymentsIcon, PendingActionsIcon, PlusIcon, ShieldCheckIcon } from './components/Icons';
import { StatusBadge } from './components/StatusBadge';
import { UnderlineTabs } from './components/UnderlineTabs';

const ext = createPortalModulesApi(api);
type HrTab = 'payroll' | 'approvals' | 'compliance-timeguard' | 'contractors';

function textOf(row: PortalRecord, ...keys: string[]): string {
  for (const key of keys) {
    const v = row[key];
    if (v !== undefined && v !== null && String(v).trim() !== '') return String(v);
  }
  return '—';
}

/** "2027-01" as the month and year the server asks for. */
function monthAndYear(period: string): { month: number; year: number } {
  const [year, month] = period.trim().split('-').map(Number);
  return { month, year };
}

/** The month a pay run or payslip is for, as YYYY-MM. */
function payPeriodOf(row: PortalRecord): string {
  const run = (row.payrollRun && typeof row.payrollRun === 'object' ? row.payrollRun : row) as PortalRecord;
  if (run.payrollYear && run.payrollMonth) return `${String(run.payrollYear)}-${String(run.payrollMonth).padStart(2, '0')}`;
  return textOf(row, 'payPeriod', 'month');
}

export default function WorkforceHrOpsPage({ orgId, isManager, isHr }: { orgId: number | null; isManager: boolean; isHr: boolean }) {
  const [tab, setTab] = useState<HrTab>('payroll');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ variant: 'success' | 'error'; text: string } | null>(null);
  const [problems, setProblems] = useState<LoadProblems>(NO_PROBLEMS);

  const [runs, setRuns] = useState<PortalRecord[]>([]);
  const [payslips, setPayslips] = useState<PortalRecord[]>([]);
  const [leaves, setLeaves] = useState<PortalRecord[]>([]);
  const [expenses, setExpenses] = useState<PortalRecord[]>([]);
  const [timesheets, setTimesheets] = useState<PortalRecord[]>([]);
  const [alerts, setAlerts] = useState<PortalRecord[]>([]);
  const [anomalies, setAnomalies] = useState<PortalRecord[]>([]);
  const [agencies, setAgencies] = useState<PortalRecord[]>([]);
  const [workers, setWorkers] = useState<PortalRecord[]>([]);

  const [runPeriod, setRunPeriod] = useState(() => localMonth());
  const [agencyName, setAgencyName] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [payslipRes, ...orgRes] = await Promise.allSettled([
        ext.listMyPayslips(),
        ...(orgId !== null
          ? [
              ext.listHrPayrollRuns(orgId),
              ext.listHrLeaveRequests(orgId),
              ext.listHrPendingExpenses(orgId),
              ext.listHrPendingTimesheets(orgId),
              ext.listHrComplianceAlerts(orgId),
              ext.listHrTimeguardAnomalies(orgId),
              ext.listHrContractorAgencies(orgId),
              ext.listHrContractorWorkers(orgId),
            ]
          : []),
      ]);
      // A list this person may not see is refused; clear it so the last organisation's records do not stay on screen.
      setPayslips(payslipRes.status === 'fulfilled' ? payslipRes.value : []);
      if (orgId === null) {
        setProblems(findLoadProblems(['payslips'], [payslipRes]));
        setRuns([]);
        setLeaves([]);
        setExpenses([]);
        setTimesheets([]);
        setAlerts([]);
        setAnomalies([]);
        setAgencies([]);
        setWorkers([]);
      } else {
        setProblems(
          findLoadProblems(
            ['payslips', 'payroll runs', 'leave requests', 'expense claims', 'timesheets', 'compliance alerts', 'TimeGuard anomalies', 'contractor agencies', 'contractor workers'],
            [payslipRes, ...orgRes],
          ),
        );
        setRuns(orgRes[0]?.status === 'fulfilled' ? orgRes[0].value : []);
        setLeaves(orgRes[1]?.status === 'fulfilled' ? orgRes[1].value : []);
        setExpenses(orgRes[2]?.status === 'fulfilled' ? orgRes[2].value : []);
        setTimesheets(orgRes[3]?.status === 'fulfilled' ? orgRes[3].value : []);
        setAlerts(orgRes[4]?.status === 'fulfilled' ? orgRes[4].value : []);
        setAnomalies(orgRes[5]?.status === 'fulfilled' ? orgRes[5].value : []);
        setAgencies(orgRes[6]?.status === 'fulfilled' ? orgRes[6].value : []);
        setWorkers(orgRes[7]?.status === 'fulfilled' ? orgRes[7].value : []);
      }
    } finally {
      setLoading(false);
    }
  }, [orgId]);

  useEffect(() => { void loadAll(); }, [loadAll]);

  async function runAction(msg: string, fn: () => Promise<unknown>) {
    setBusy(true);
    setNotice(null);
    try {
      await fn();
      setNotice({ variant: 'success', text: msg });
      await loadAll();
    } catch (err) {
      setNotice({ variant: 'error', text: err instanceof Error ? err.message : 'Request failed' });
    } finally {
      setBusy(false);
    }
  }

  if (orgId === null) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="HR Payroll, Approvals, Compliance & Contractors"
          description="Execute monthly payroll cycles & payslips, approve leave/expense/timesheet queues, audit TimeGuard & PF/ESI alerts, and manage contractor agencies."
        />
        <EmptyState
          title="No active HRM organisation"
          description="Ask an HR administrator to link your account to an HRM organisation to manage payroll, approvals, compliance, and contractors."
        />
        <Card>
          <CardHeader><CardTitle>My Payslips</CardTitle></CardHeader>
          <CardContent>
            {loading ? (
              <div className="grid min-h-24 place-items-center"><Spinner label="Loading payslips" /></div>
            ) : (
              <DataTable
                rows={payslips}
                getRowId={(r, i) => String(r.id ?? i)}
                emptyState="No payslips available yet. Published monthly salary slips appear here."
                columns={[
                  { key: 'payPeriod', header: 'Pay Period', cell: (ps) => payPeriodOf(ps) },
                  { key: 'netPay', header: 'Net Pay', cell: (ps) => <span className="font-mono-num font-semibold">INR {textOf(ps, 'netPay', 'netSalary')}</span> },
                  { key: 'status', header: 'Status', cell: () => <StatusBadge status="PAID" label="Paid" /> },
                ]}
              />
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  const pendingApprovalCount = leaves.length + expenses.length + timesheets.length;
  const complianceCount = alerts.length + anomalies.length;

  function handleRegisterAgency(e: FormEvent) {
    e.preventDefault();
    if (!agencyName.trim()) return;
    void runAction('Contractor agency added.', async () => {
      await ext.createHrContractorAgency(orgId!, { agencyName: agencyName.trim() });
      setAgencyName('');
    });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="HR Payroll, Approvals, Compliance & Contractors"
        description="Manage payroll runs, review expense and timesheet queues, resolve TimeGuard alerts, and oversee contractor agencies."
        actions={
          isHr ? (
            <div className="flex flex-wrap items-center gap-2">
              <Input
                aria-label="Pay period (YYYY-MM)"
                placeholder="YYYY-MM"
                className="h-10 w-32 font-mono-num"
                value={runPeriod}
                onChange={(e) => setRunPeriod(e.target.value)}
              />
              <Button
                leftIcon={<PlusIcon size={16} />}
                disabled={busy || !/^\d{4}-(0[1-9]|1[0-2])$/.test(runPeriod.trim())}
                onClick={() => void runAction('Payroll run created.', () => ext.createHrPayrollRun(orgId, monthAndYear(runPeriod)))}
              >
                Create Pay Run
              </Button>
            </div>
          ) : undefined
        }
      />

      {notice && <NotificationBanner variant={notice.variant} onDismiss={() => setNotice(null)}>{notice.text}</NotificationBanner>}
      <LoadProblemsBanner problems={problems} onRetry={() => void loadAll()} />

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Payroll Runs"
          value={<span className="font-mono-num">{runs.length}</span>}
          helper={`My payslips: ${payslips.length}`}
          icon={<PaymentsIcon size={18} />}
        />
        <StatCard
          label="Pending Approvals"
          value={<span className="font-mono-num">{pendingApprovalCount}</span>}
          helper={`${leaves.length} leaves · ${expenses.length} expenses · ${timesheets.length} timesheets`}
          icon={<PendingActionsIcon size={18} />}
        />
        <StatCard
          label="Compliance & TimeGuard"
          value={<span className={complianceCount > 0 ? 'font-mono-num text-[var(--mana-danger)]' : 'font-mono-num'}>{complianceCount}</span>}
          helper={`${alerts.length} alerts · ${anomalies.length} anomalies`}
          icon={<AlertTriangleIcon size={18} />}
        />
        <StatCard
          label="Contractor Agencies"
          value={<span className="font-mono-num">{agencies.length}</span>}
          helper={`${workers.length} agency workers`}
          icon={<BuildingIcon size={18} />}
        />
      </section>

      <UnderlineTabs
        ariaLabel="HR operations sections"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'payroll', label: 'Payroll & Payslips' },
          { id: 'approvals', label: 'Leaves, Expenses & Timesheets', badge: pendingApprovalCount || undefined },
          { id: 'compliance-timeguard', label: 'Compliance & TimeGuard', badge: complianceCount || undefined },
          { id: 'contractors', label: 'Contractor Agencies', badge: agencies.length || undefined },
        ]}
      />

      {loading ? <div className="grid min-h-40 place-items-center"><Spinner label="Loading HR operations" /></div> : null}

      {!loading && tab === 'payroll' && (
        <div className="space-y-6">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-heading text-base font-bold text-[var(--foreground)]">Organisation Payroll Runs</h2>
              {isHr ? <Badge variant="primary">HR Controls</Badge> : null}
            </div>
            <DataTable
              rows={runs}
              getRowId={(r, i) => String(r.id ?? i)}
              emptyState="No payroll runs created yet."
              columns={[
                { key: 'id', header: 'Run ID', cell: (r) => <span className="font-mono-num text-xs text-[var(--muted-foreground)]">{textOf(r, 'runCode', 'id')}</span> },
                { key: 'payPeriod', header: 'Pay Period', cell: (r) => <span className="font-medium">{payPeriodOf(r)}</span> },
                { key: 'grossTotal', header: 'Gross Total', cell: (r) => <span className="font-mono-num text-xs">{r.grossTotal !== undefined ? `INR ${String(r.grossTotal)}` : '—'}</span> },
                { key: 'status', header: 'Status', cell: (r) => <StatusBadge status={textOf(r, 'status')} /> },
                {
                  key: 'actions',
                  header: 'Actions',
                  align: 'right',
                  cell: (run) => {
                    const id = run.id == null ? '' : String(run.id);
                    const st = String(run.status ?? '').toUpperCase();
                    if (!isHr || !id) return <span className="text-xs text-[var(--muted-foreground)]">View only</span>;
                    if (st === 'PUBLISHED' || st === 'PAID') {
                      return <span className="text-xs text-[var(--muted-foreground)]">Published</span>;
                    }
                    return (
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {st !== 'PROCESSED' && st !== 'APPROVED' && (
                          <Button size="sm" variant="outline" disabled={busy} onClick={() => void runAction('Payroll processed.', () => ext.processHrPayrollRun(orgId, id))}>Process</Button>
                        )}
                        {st !== 'APPROVED' && (
                          <Button size="sm" variant="outline" disabled={busy} onClick={() => void runAction('Payroll approved.', () => ext.approveHrPayrollRun(orgId, id))}>Approve</Button>
                        )}
                        <Button size="sm" disabled={busy} onClick={() => void runAction('Payslips published.', () => ext.publishHrPayrollRun(orgId, id))}>Publish</Button>
                      </div>
                    );
                  },
                },
              ]}
            />
          </div>

          <div className="space-y-3">
            <h2 className="font-heading text-base font-bold text-[var(--foreground)]">My Payslips</h2>
            <DataTable
              rows={payslips}
              getRowId={(r, i) => String(r.id ?? i)}
              emptyState="No payslips available yet. Published monthly salary slips appear here."
              columns={[
                { key: 'payPeriod', header: 'Pay Period', cell: (ps) => payPeriodOf(ps) },
                { key: 'netPay', header: 'Net Pay', cell: (ps) => <span className="font-mono-num font-semibold">INR {textOf(ps, 'netPay', 'netSalary')}</span> },
                { key: 'status', header: 'Status', cell: (ps) => <StatusBadge status={textOf(ps, 'status') === '—' ? 'PAID' : textOf(ps, 'status')} /> },
              ]}
            />
          </div>
        </div>
      )}

      {!loading && tab === 'approvals' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>Leave Requests ({leaves.length})</CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-[var(--border)]">
              {leaves.length === 0 ? (
                <p className="py-4 text-sm text-[var(--muted-foreground)]">No pending leave requests.</p>
              ) : (
                leaves.map((l, idx) => {
                  const id = l.id == null ? null : String(l.id);
                  return (
                    <div key={id ?? `leave-${idx}`} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[var(--foreground)]">{textOf(l, 'employeeName', 'leaveType')}</p>
                        <p className="font-mono-num text-xs text-[var(--muted-foreground)]">{textOf(l, 'fromDate', 'status')}</p>
                      </div>
                      <div className="flex shrink-0 gap-1.5">
                        <Button size="sm" disabled={busy || !id} onClick={() => id && void runAction('Leave approved.', () => ext.approveHrLeaveRequest(id))}>Approve</Button>
                        <Button size="sm" variant="outline" className="text-[var(--destructive)]" disabled={busy || !id} onClick={() => id && void runAction('Leave rejected.', () => ext.rejectHrLeaveRequest(id))}>Reject</Button>
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Expense Claims Queue ({expenses.length})</CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-[var(--border)]">
              {expenses.length === 0 ? (
                <p className="py-4 text-sm text-[var(--muted-foreground)]">No pending expense claims.</p>
              ) : (
                expenses.map((ex, idx) => {
                  const id = ex.id == null ? null : String(ex.id);
                  return (
                    <div key={id ?? `expense-${idx}`} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[var(--foreground)]">{textOf(ex, 'title', 'category')}</p>
                        <p className="font-mono-num text-xs text-[var(--muted-foreground)]">INR {textOf(ex, 'amount')}</p>
                      </div>
                      <Button size="sm" disabled={busy || !id} onClick={() => id && void runAction('Expense approved.', () => ext.approveHrExpenseClaim(orgId, id))}>Approve</Button>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Timesheets Queue ({timesheets.length})</CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-[var(--border)]">
              {timesheets.length === 0 ? (
                <p className="py-4 text-sm text-[var(--muted-foreground)]">No pending timesheets.</p>
              ) : (
                timesheets.map((ts, idx) => {
                  const id = ts.id == null ? null : String(ts.id);
                  return (
                    <div key={id ?? `ts-${idx}`} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[var(--foreground)]">{textOf(ts, 'employeeName', 'weekLabel')}</p>
                        <p className="font-mono-num text-xs text-[var(--muted-foreground)]">{textOf(ts, 'totalHours', 'weekStartDate')}</p>
                      </div>
                      <Button size="sm" disabled={busy || !id} onClick={() => id && void runAction('Timesheet approved.', () => ext.approveHrTimesheet(id))}>Approve</Button>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {!loading && tab === 'compliance-timeguard' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-heading text-base font-bold text-[var(--foreground)]">Statutory Compliance &amp; TimeGuard Anomalies</h2>
            {isManager ? (
              <Button size="sm" variant="outline" leftIcon={<ShieldCheckIcon size={15} />} disabled={busy} onClick={() => void runAction('Compliance scan completed.', () => ext.generateHrComplianceAlerts(orgId))}>
                Run Compliance Scan
              </Button>
            ) : null}
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Statutory Compliance Alerts ({alerts.length})</CardTitle></CardHeader>
              <CardContent className="divide-y divide-[var(--border)]">
                {alerts.length === 0 ? (
                  <p className="py-4 text-sm text-[var(--muted-foreground)]">No active compliance alerts.</p>
                ) : (
                  alerts.map((al, idx) => (
                    <div key={String(al.id ?? idx)} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[var(--foreground)]">{textOf(al, 'title', 'alertType')}</p>
                        <p className="text-xs text-[var(--muted-foreground)]">{textOf(al, 'description', 'severity')}</p>
                      </div>
                      <Button size="sm" variant="outline" disabled={busy || al.id == null} onClick={() => al.id != null && void runAction('Alert resolved.', () => ext.resolveHrComplianceAlert(orgId, String(al.id)))}>Resolve</Button>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>TimeGuard Attendance Anomalies ({anomalies.length})</CardTitle></CardHeader>
              <CardContent className="divide-y divide-[var(--border)]">
                {anomalies.length === 0 ? (
                  <p className="py-4 text-sm text-[var(--muted-foreground)]">No open TimeGuard anomalies.</p>
                ) : (
                  anomalies.map((an, idx) => (
                    <div key={String(an.id ?? idx)} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[var(--foreground)]">{textOf(an, 'employeeName', 'anomalyType')}</p>
                        <p className="text-xs text-[var(--muted-foreground)]">{textOf(an, 'details', 'anomalyDate')}</p>
                      </div>
                      <Button size="sm" variant="outline" disabled={busy || an.id == null} onClick={() => an.id != null && void runAction('Anomaly resolved.', () => ext.resolveHrTimeguardAnomaly(orgId, String(an.id)))}>Resolve</Button>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {!loading && tab === 'contractors' && (
        <div className="grid gap-6 lg:grid-cols-3">
          {isManager ? (
            <Card className="h-fit">
              <CardHeader><CardTitle>Register Contractor Agency</CardTitle></CardHeader>
              <CardContent>
                <form className="space-y-4" onSubmit={handleRegisterAgency}>
                  <FormField label="Agency Name" htmlFor="agency-name-input" required>
                    <Input id="agency-name-input" placeholder="e.g., Pacific Temp Staffing" value={agencyName} onChange={(e) => setAgencyName(e.target.value)} required />
                  </FormField>
                  <Button type="submit" className="w-full" disabled={busy || !agencyName.trim()}>Register Agency</Button>
                </form>
              </CardContent>
            </Card>
          ) : null}

          <div className={`${isManager ? 'lg:col-span-2' : 'lg:col-span-3'} space-y-6`}>
            <DataTable
              rows={agencies}
              getRowId={(r, i) => String(r.id ?? i)}
              emptyState="No contractor agencies registered yet."
              columns={[
                { key: 'name', header: 'Agency', cell: (ag) => <span className="font-medium">{textOf(ag, 'agencyName', 'name')}</span> },
                { key: 'contact', header: 'Contact', cell: (ag) => <span className="text-xs text-[var(--muted-foreground)]">{textOf(ag, 'email', 'phone')}</span> },
                { key: 'status', header: 'Status', cell: (ag) => <StatusBadge status={textOf(ag, 'complianceStatus', 'status')} /> },
              ]}
            />
            <Card>
              <CardHeader><CardTitle>Contractor Workers ({workers.length})</CardTitle></CardHeader>
              <CardContent>
                <DataTable
                  rows={workers}
                  getRowId={(r, i) => String(r.id ?? i)}
                  emptyState="No contractor workers linked yet."
                  columns={[
                    { key: 'name', header: 'Worker', cell: (w) => <span className="font-medium">{textOf(w, 'fullName', 'workerName', 'name')}</span> },
                    { key: 'agency', header: 'Agency / Role', cell: (w) => <span className="text-xs text-[var(--muted-foreground)]">{textOf(w, 'agencyName', 'role', 'trade')}</span> },
                    { key: 'status', header: 'Status', cell: (w) => <StatusBadge status={textOf(w, 'status', 'complianceStatus')} /> },
                  ]}
                />
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
