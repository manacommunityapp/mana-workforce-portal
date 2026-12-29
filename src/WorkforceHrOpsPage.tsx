import { useCallback, useEffect, useState } from 'react';
import { createPortalModulesApi, type PortalRecord } from '@manacommunityapp/api-sdk';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState, Input, NotificationBanner, PageHeader, Spinner, StatCard } from '@manacommunityapp/ui-kit';
import { api } from './lib/api';
import { localMonth } from './lib/dates';

const ext = createPortalModulesApi(api);
type HrTab = 'payroll' | 'approvals' | 'compliance-timeguard' | 'contractors';

function textOf(row: PortalRecord, ...keys: string[]): string {
  for (const key of keys) {
    const v = row[key];
    if (v !== undefined && v !== null && String(v).trim() !== '') return String(v);
  }
  return '-';
}

export default function WorkforceHrOpsPage({ orgId, isManager, isHr }: { orgId: number | null; isManager: boolean; isHr: boolean }) {
  const [tab, setTab] = useState<HrTab>('payroll');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ variant: 'success' | 'error'; text: string } | null>(null);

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
        setRuns([]);
        setLeaves([]);
        setExpenses([]);
        setTimesheets([]);
        setAlerts([]);
        setAnomalies([]);
        setAgencies([]);
        setWorkers([]);
      } else {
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
        <Card>
          <CardContent className="p-6">
            <EmptyState
              title="No active HRM organisation"
              description="Ask an HR administrator to link your account to an HRM organisation to manage payroll, approvals, compliance, and contractors."
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>My Payslips</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {loading ? <div className="grid min-h-24 place-items-center"><Spinner label="Loading payslips" /></div> : payslips.length === 0 ? <EmptyState title="No payslips available" description="Published monthly salary slips appear here." /> : payslips.map((ps, idx) => (
              <div key={String(ps.id ?? idx)} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                <span>{textOf(ps, 'payPeriod', 'month')}</span>
                <Badge variant="success">INR {textOf(ps, 'netPay', 'netSalary')}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={`HR Payroll, Approvals, Compliance & Contractors (Org #${orgId})`}
        description="Execute monthly payroll cycles & payslips, approve leave/expense/timesheet queues, audit TimeGuard & PF/ESI alerts, and manage contractor agencies."
      />

      {notice && <NotificationBanner variant={notice.variant} onDismiss={() => setNotice(null)}>{notice.text}</NotificationBanner>}

      <div className="grid gap-4 md:grid-cols-4">
        <StatCard label="Payroll Runs" value={runs.length} helper={`My Payslips: ${payslips.length}`} />
        <StatCard label="Pending Approvals" value={leaves.length + expenses.length + timesheets.length} />
        <StatCard label="Compliance & TimeGuard" value={alerts.length + anomalies.length} />
        <StatCard label="Contractor Agencies" value={agencies.length} helper={`Workers: ${workers.length}`} />
      </div>

      <div className="flex flex-wrap gap-2">
        {(
          [
            ['payroll', 'Payroll & Payslips'],
            ['approvals', 'Leaves, Expenses & Timesheets'],
            ['compliance-timeguard', 'Compliance & TimeGuard'],
            ['contractors', 'Contractor Agencies'],
          ] as Array<[HrTab, string]>
        ).map(([id, label]) => (
          <Button key={id} variant={tab === id ? 'primary' : 'outline'} size="sm" onClick={() => setTab(id)}>{label}</Button>
        ))}
      </div>

      {loading ? <div className="grid min-h-40 place-items-center"><Spinner label="Loading HR operations" /></div> : null}

      {!loading && tab === 'payroll' && (
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Organization Payroll Runs</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {isHr ? (
                <div className="flex gap-2">
                  <Input placeholder="YYYY-MM" value={runPeriod} onChange={(e) => setRunPeriod(e.target.value)} />
                  <Button disabled={busy} onClick={() => void runAction('Payroll run created.', () => ext.createHrPayrollRun(orgId, { payPeriod: runPeriod }))}>New Run</Button>
                </div>
              ) : null}
              {runs.map((run, idx) => {
                const id = String(run.id ?? idx);
                return (
                  <div key={id} className="space-y-2 rounded-lg border p-3 text-sm">
                    <div className="flex items-center justify-between">
                      <strong>{textOf(run, 'payPeriod', 'name')}</strong>
                      <Badge>{textOf(run, 'status')}</Badge>
                    </div>
                    {isHr ? (
                      <div className="flex flex-wrap gap-2">
                        <Button size="sm" variant="outline" disabled={busy} onClick={() => void runAction('Payroll processed.', () => ext.processHrPayrollRun(orgId, id))}>Process</Button>
                        <Button size="sm" variant="outline" disabled={busy} onClick={() => void runAction('Payroll approved.', () => ext.approveHrPayrollRun(orgId, id))}>Approve</Button>
                        <Button size="sm" disabled={busy} onClick={() => void runAction('Payslips published.', () => ext.publishHrPayrollRun(orgId, id))}>Publish</Button>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>My Payslips</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {payslips.length === 0 ? <EmptyState title="No payslips available" description="Published monthly salary slips appear here." /> : payslips.map((ps, idx) => (
                <div key={String(ps.id ?? idx)} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                  <span>{textOf(ps, 'payPeriod', 'month')}</span>
                  <Badge variant="success">INR {textOf(ps, 'netPay', 'netSalary')}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {!loading && tab === 'approvals' && (
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader><CardTitle>Leave Requests</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {leaves.map((l, idx) => {
                const id = String(l.id ?? idx);
                return (
                  <div key={id} className="space-y-2 rounded-lg border p-2.5 text-sm">
                    <p className="font-semibold">{textOf(l, 'employeeName', 'leaveType')}</p>
                    <div className="flex gap-2">
                      <Button size="sm" disabled={busy} onClick={() => void runAction('Leave approved.', () => ext.approveHrLeaveRequest(id))}>Approve</Button>
                      <Button size="sm" variant="outline" disabled={busy} onClick={() => void runAction('Leave rejected.', () => ext.rejectHrLeaveRequest(id))}>Reject</Button>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Expense Claims</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {expenses.map((ex, idx) => {
                const id = String(ex.id ?? idx);
                return (
                  <div key={id} className="flex items-center justify-between rounded-lg border p-2.5 text-sm">
                    <span>{textOf(ex, 'title', 'category')} · INR {textOf(ex, 'amount')}</span>
                    <Button size="sm" disabled={busy} onClick={() => void runAction('Expense approved.', () => ext.approveHrExpenseClaim(orgId, id))}>Approve</Button>
                  </div>
                );
              })}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Pending Timesheets</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {timesheets.map((ts, idx) => {
                const id = String(ts.id ?? idx);
                return (
                  <div key={id} className="flex items-center justify-between rounded-lg border p-2.5 text-sm">
                    <span>{textOf(ts, 'employeeName', 'weekLabel')}</span>
                    <Button size="sm" disabled={busy} onClick={() => void runAction('Timesheet approved.', () => ext.approveHrTimesheet(id))}>Approve</Button>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>
      )}

      {!loading && tab === 'compliance-timeguard' && (
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Statutory Compliance Alerts</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {isManager ? <Button size="sm" variant="outline" disabled={busy} onClick={() => void runAction('Compliance scan completed.', () => ext.generateHrComplianceAlerts(orgId))}>Run Compliance Scan</Button> : null}
              {alerts.map((al, idx) => (
                <div key={String(al.id ?? idx)} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                  <span>{textOf(al, 'title', 'alertType')}</span>
                  <Button size="sm" variant="outline" disabled={busy} onClick={() => void runAction('Alert resolved.', () => ext.resolveHrComplianceAlert(orgId, String(al.id ?? idx)))}>Resolve</Button>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>TimeGuard Attendance Anomalies</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {anomalies.map((an, idx) => (
                <div key={String(an.id ?? idx)} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                  <span>{textOf(an, 'employeeName', 'anomalyType')}</span>
                  <Button size="sm" variant="outline" disabled={busy} onClick={() => void runAction('Anomaly resolved.', () => ext.resolveHrTimeguardAnomaly(orgId, String(an.id ?? idx)))}>Resolve</Button>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {!loading && tab === 'contractors' && (
        <div className="space-y-4">
          {isManager ? (
            <Card>
              <CardHeader><CardTitle>Register Staffing / Housekeeping Agency</CardTitle></CardHeader>
              <CardContent className="flex flex-wrap gap-3">
                <Input placeholder="Agency name" value={agencyName} onChange={(e) => setAgencyName(e.target.value)} className="max-w-xs" />
                <Button disabled={busy || !agencyName.trim()} onClick={() => void runAction('Contractor agency added.', async () => {
                  await ext.createHrContractorAgency(orgId, { name: agencyName.trim() });
                  setAgencyName('');
                })}>Register Agency</Button>
              </CardContent>
            </Card>
          ) : null}
          <div className="grid gap-3 md:grid-cols-2">
            {agencies.map((ag, idx) => (
              <Card key={String(ag.id ?? idx)}><CardContent className="flex items-center justify-between p-4 text-sm">
                <span>{textOf(ag, 'name', 'agencyName')}</span>
                <Badge>{textOf(ag, 'status')}</Badge>
              </CardContent></Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
