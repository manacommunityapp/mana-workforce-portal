import { useEffect, useState, type FormEvent } from 'react';
import type { HrAttendanceRecord, HrEmployeeSummary, HrLeaveRequest, HrLeaveType } from '@manacommunityapp/types';
import { Button, Card, CardContent, DataTable, EmptyState, FormField, Input, Modal, NotificationBanner, PageHeader, Select, Textarea } from '@manacommunityapp/ui-kit';
import { workforceApi } from './lib/api';
import { LoadProblemsBanner } from './lib/LoadProblemsBanner';
import { NO_PROBLEMS, trackLoads } from './lib/loadProblems';
import { localDate } from './lib/dates';
import { PlusIcon, SearchIcon } from './components/Icons';
import { StatusBadge } from './components/StatusBadge';
import { UnderlineTabs } from './components/UnderlineTabs';

type Tab = 'directory' | 'attendance' | 'leaves';

export default function DirectoryAttendancePage({ orgId, isManager }: { orgId: number | null; isManager: boolean }) {
  const [tab, setTab] = useState<Tab>('directory');
  const [search, setSearch] = useState('');
  const [employees, setEmployees] = useState<HrEmployeeSummary[]>([]);
  const [totalEmployees, setTotalEmployees] = useState(0);
  const [attendance, setAttendance] = useState<HrAttendanceRecord[]>([]);
  const [myLeaves, setMyLeaves] = useState<HrLeaveRequest[]>([]);
  const [pendingLeaves, setPendingLeaves] = useState<HrLeaveRequest[]>([]);
  const [leaveTypes, setLeaveTypes] = useState<HrLeaveType[]>([]);
  const [loading, setLoading] = useState(false);
  const [problems, setProblems] = useState(NO_PROBLEMS);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [applyOpen, setApplyOpen] = useState(false);
  const [leaveForm, setLeaveForm] = useState({ leaveTypeId: '', fromDate: '', toDate: '', reason: '' });

  async function loadData(targetOrgId: number) {
    setLoading(true);
    setError('');
    try {
      const loads = trackLoads();
      const now = new Date();
      const from = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
      const to = localDate(now);
      const [empRes, attRes, myLeaveRes, typesRes, pendingRes] = await Promise.all([
        loads.load('employees', workforceApi.getEmployees(targetOrgId, { search: search.trim() || undefined }), ({ content: [], totalElements: 0, totalPages: 0 })),
        loads.load('your attendance', workforceApi.getMyAttendance(targetOrgId, from, to), []),
        loads.load('your leave requests', workforceApi.getMyLeaveRequests(targetOrgId), ({ content: [], totalElements: 0, totalPages: 0 })),
        loads.load('leave types', workforceApi.getLeaveTypes(targetOrgId), []),
        isManager ? loads.load('pending leave requests', workforceApi.getPendingLeaveRequests(targetOrgId), ({ content: [], totalElements: 0, totalPages: 0 })) : Promise.resolve({ content: [] }),
      ]);
      setEmployees(empRes.content);
      setTotalEmployees(empRes.totalElements ?? empRes.content.length);
      setAttendance(attRes);
      setMyLeaves(myLeaveRes.content);
      setLeaveTypes(typesRes);
      setPendingLeaves(pendingRes.content);
      setProblems(loads.problems());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Failed to load HR directory data.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (orgId) void loadData(orgId);
  }, [orgId, isManager]);

  async function handleApplyLeave(event: FormEvent) {
    event.preventDefault();
    if (!orgId || !leaveForm.leaveTypeId || !leaveForm.fromDate || !leaveForm.toDate) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await workforceApi.applyLeave(orgId, {
        leaveTypeId: Number(leaveForm.leaveTypeId),
        fromDate: leaveForm.fromDate,
        toDate: leaveForm.toDate,
        reason: leaveForm.reason.trim() || undefined,
      });
      setApplyOpen(false);
      setLeaveForm({ leaveTypeId: '', fromDate: '', toDate: '', reason: '' });
      setNotice('Leave request submitted for manager approval.');
      await loadData(orgId);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not submit leave request.');
    } finally {
      setBusy(false);
    }
  }

  async function handleLeaveDecision(id: number, decision: 'approve' | 'reject') {
    if (!orgId) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (decision === 'approve') await workforceApi.approveLeave(id, orgId);
      else await workforceApi.rejectLeave(id, orgId);
      setNotice(`Leave request ${decision === 'approve' ? 'approved' : 'rejected'}.`);
      await loadData(orgId);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update leave request.');
    } finally {
      setBusy(false);
    }
  }

  if (!orgId) return <EmptyState title="Select an organisation" description="Choose an organisation to view its employee directory, attendance, and leave requests." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Directory, Attendance & Leaves"
        description="Browse the employee directory, review daily attendance logs, and manage leave requests."
        actions={
          <Button leftIcon={<PlusIcon size={16} />} onClick={() => setApplyOpen(true)}>
            Apply Leave
          </Button>
        }
      />

      {notice ? <NotificationBanner variant="success" onDismiss={() => setNotice('')}>{notice}</NotificationBanner> : null}
      {error ? <NotificationBanner variant="error" onDismiss={() => setError('')}>{error}</NotificationBanner> : null}
      {loading ? null : <LoadProblemsBanner problems={problems} onRetry={() => void loadData(orgId)} />}

      <UnderlineTabs
        ariaLabel="Directory and attendance sections"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'directory', label: 'Employee Directory', badge: totalEmployees || employees.length },
          { id: 'attendance', label: 'My Attendance' },
          { id: 'leaves', label: 'Leaves', badge: pendingLeaves.length > 0 ? `${pendingLeaves.length} pending` : undefined },
        ]}
      />

      {tab === 'directory' ? (
        <div className="space-y-4">
          <form
            className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
            onSubmit={(e) => {
              e.preventDefault();
              void loadData(orgId);
            }}
          >
            <div className="flex w-full max-w-md gap-2">
              <div className="relative flex-1">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)]">
                  <SearchIcon size={15} />
                </span>
                <Input
                  id="hr-emp-search"
                  aria-label="Search employees"
                  placeholder="Search by name, code, or email…"
                  className="pl-9"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <Button type="submit" variant="outline" disabled={loading}>Search</Button>
            </div>
            <span className="text-xs text-[var(--muted-foreground)]">
              Showing {employees.length} of {totalEmployees || employees.length} employees
            </span>
          </form>

          <DataTable
            loading={loading}
            rows={employees}
            getRowId={(r) => r.id}
            emptyState="No matching employees found."
            columns={[
              {
                key: 'employeeCode',
                header: 'Code',
                cell: (r) => <span className="font-mono-num text-xs text-[var(--muted-foreground)]">{r.employeeCode}</span>,
              },
              {
                key: 'name',
                header: 'Employee',
                cell: (r) => (
                  <div>
                    <p className="font-medium text-[var(--foreground)]">{`${r.firstName} ${r.lastName ?? ''}`.trim()}</p>
                    {r.workEmail ? <p className="text-xs text-[var(--muted-foreground)]">{r.workEmail}</p> : null}
                  </div>
                ),
              },
              { key: 'departmentName', header: 'Department', cell: (r) => r.departmentName ?? '—' },
              { key: 'designationName', header: 'Designation', cell: (r) => r.designationName ?? '—' },
              {
                key: 'employmentStatus',
                header: 'Status',
                cell: (r) => <StatusBadge status={r.employmentStatus} />,
              },
            ]}
          />
        </div>
      ) : null}

      {tab === 'attendance' ? (
        <DataTable
          loading={loading}
          rows={attendance}
          getRowId={(r) => r.id}
          columns={[
            { key: 'attendanceDate', header: 'Date', cell: (r) => <span className="font-mono-num text-xs">{r.attendanceDate}</span> },
            {
              key: 'firstCheckIn',
              header: 'Check-In',
              cell: (r) => (
                <span className="font-mono-num text-xs text-[var(--muted-foreground)]">
                  {r.firstCheckIn ? new Date(r.firstCheckIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
                </span>
              ),
            },
            {
              key: 'lastCheckOut',
              header: 'Check-Out',
              cell: (r) => (
                <span className="font-mono-num text-xs text-[var(--muted-foreground)]">
                  {r.lastCheckOut ? new Date(r.lastCheckOut).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
                </span>
              ),
            },
            {
              key: 'totalWorkMinutes',
              header: 'Time Worked',
              cell: (r) => <span className="font-mono-num text-xs">{Math.floor(r.totalWorkMinutes / 60)}h {r.totalWorkMinutes % 60}m</span>,
            },
            {
              key: 'attendanceStatus',
              header: 'Status',
              cell: (r) => <StatusBadge status={r.attendanceStatus} />,
            },
          ]}
        />
      ) : null}

      {tab === 'leaves' ? (
        <div className="space-y-6">
          {isManager ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-heading text-base font-bold text-[var(--foreground)]">Pending Leave Approvals</h2>
                <span className="text-xs text-[var(--muted-foreground)]">Requires HR or manager action</span>
              </div>
              <DataTable
                rows={pendingLeaves}
                getRowId={(r) => r.id}
                emptyState="No pending leave approvals."
                columns={[
                  { key: 'employeeName', header: 'Employee', cell: (r) => <span className="font-medium">{r.employeeName ?? r.employeeCode ?? '—'}</span> },
                  { key: 'leaveTypeName', header: 'Leave Type', cell: (r) => r.leaveTypeName ?? '—' },
                  {
                    key: 'dates',
                    header: 'Date Range',
                    cell: (r) => <span className="font-mono-num text-xs text-[var(--muted-foreground)]">{r.fromDate} → {r.toDate} ({r.totalDays}d)</span>,
                  },
                  { key: 'reason', header: 'Reason', cell: (r) => r.reason ?? '—' },
                  {
                    key: 'actions',
                    header: 'Actions',
                    align: 'right',
                    cell: (r) => (
                      <div className="flex justify-end gap-2">
                        <Button size="sm" disabled={busy} onClick={() => void handleLeaveDecision(r.id, 'approve')}>Approve</Button>
                        <Button size="sm" variant="outline" className="text-[var(--destructive)]" disabled={busy} onClick={() => void handleLeaveDecision(r.id, 'reject')}>Reject</Button>
                      </div>
                    ),
                  },
                ]}
              />
            </div>
          ) : null}

          <div className="space-y-3">
            <h2 className="font-heading text-base font-bold text-[var(--foreground)]">My Leave Requests</h2>
            <DataTable
              rows={myLeaves}
              getRowId={(r) => r.id}
              emptyState="No leave requests submitted."
              columns={[
                { key: 'leaveTypeName', header: 'Type', cell: (r) => r.leaveTypeName ?? '—' },
                { key: 'dates', header: 'Dates', cell: (r) => <span className="font-mono-num text-xs text-[var(--muted-foreground)]">{r.fromDate} → {r.toDate}</span> },
                { key: 'totalDays', header: 'Days', cell: (r) => <span className="font-mono-num text-xs">{r.totalDays}</span> },
                { key: 'approvalStatus', header: 'Status', cell: (r) => <StatusBadge status={r.approvalStatus} /> },
              ]}
            />
          </div>
        </div>
      ) : null}

      <Modal open={applyOpen} onClose={() => setApplyOpen(false)} title="Apply for Leave">
        <form className="space-y-4" onSubmit={handleApplyLeave}>
          <FormField label="Leave Type" htmlFor="leave-type-select" required>
            <Select id="leave-type-select" value={leaveForm.leaveTypeId} onChange={(e) => setLeaveForm((p) => ({ ...p, leaveTypeId: e.target.value }))} required>
              <option value="">Select leave type</option>
              {leaveTypes.map((lt) => (
                <option key={lt.id} value={lt.id}>{lt.leaveName}</option>
              ))}
            </Select>
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="From Date" htmlFor="leave-from-date" required>
              <Input id="leave-from-date" type="date" value={leaveForm.fromDate} onChange={(e) => setLeaveForm((p) => ({ ...p, fromDate: e.target.value }))} required />
            </FormField>
            <FormField label="To Date" htmlFor="leave-to-date" required>
              <Input id="leave-to-date" type="date" value={leaveForm.toDate} onChange={(e) => setLeaveForm((p) => ({ ...p, toDate: e.target.value }))} required />
            </FormField>
          </div>
          <FormField label="Reason (Optional)" htmlFor="leave-reason">
            <Textarea id="leave-reason" placeholder="Add context for your manager…" value={leaveForm.reason} onChange={(e) => setLeaveForm((p) => ({ ...p, reason: e.target.value }))} />
          </FormField>
          <div className="flex justify-end gap-2 border-t border-[var(--border)] pt-3">
            <Button type="button" variant="outline" onClick={() => setApplyOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={busy}>{busy ? 'Submitting…' : 'Submit Leave Request'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
