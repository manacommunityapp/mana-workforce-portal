import { useEffect, useState, type FormEvent } from 'react';
import type { HrAttendanceRecord, HrEmployeeSummary, HrLeaveRequest, HrLeaveType } from '@manacommunityapp/types';
import { Badge, Button, Card, CardContent, DataTable, EmptyState, FormField, Input, Modal, NotificationBanner, PageHeader, Select, Textarea } from '@manacommunityapp/ui-kit';
import { workforceApi } from './lib/api';
import { LoadProblemsBanner } from './lib/LoadProblemsBanner';
import { NO_PROBLEMS, trackLoads } from './lib/loadProblems';
import { localDate } from './lib/dates';

type Tab = 'directory' | 'attendance' | 'leaves';

export default function DirectoryAttendancePage({ orgId, isManager }: { orgId: number | null; isManager: boolean }) {
  const [tab, setTab] = useState<Tab>('directory');
  const [search, setSearch] = useState('');
  const [employees, setEmployees] = useState<HrEmployeeSummary[]>([]);
  const [attendance, setAttendance] = useState<HrAttendanceRecord[]>([]);
  const [myLeaves, setMyLeaves] = useState<HrLeaveRequest[]>([]);
  const [pendingLeaves, setPendingLeaves] = useState<HrLeaveRequest[]>([]);
  const [leaveTypes, setLeaveTypes] = useState<HrLeaveType[]>([]);
  const [loading, setLoading] = useState(false);
  const [problems, setProblems] = useState(NO_PROBLEMS);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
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
    try {
      await workforceApi.applyLeave(orgId, {
        leaveTypeId: Number(leaveForm.leaveTypeId),
        fromDate: leaveForm.fromDate,
        toDate: leaveForm.toDate,
        reason: leaveForm.reason.trim() || undefined,
      });
      setApplyOpen(false);
      setLeaveForm({ leaveTypeId: '', fromDate: '', toDate: '', reason: '' });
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
    try {
      if (decision === 'approve') await workforceApi.approveLeave(id, orgId);
      else await workforceApi.rejectLeave(id, orgId);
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
        description="Search employees, inspect attendance logs, apply for leave, and review pending approvals."
        actions={<Button onClick={() => setApplyOpen(true)}>Apply Leave</Button>}
      />

      {error ? <NotificationBanner variant="error">{error}</NotificationBanner> : null}
      {loading ? null : <LoadProblemsBanner problems={problems} onRetry={() => void loadData(orgId)} />}

      <div className="flex flex-wrap gap-2">
        {([
          { id: 'directory', label: 'Employee Directory' },
          { id: 'attendance', label: 'My Attendance' },
          { id: 'leaves', label: `Leaves${pendingLeaves.length ? ` (${pendingLeaves.length} pending)` : ''}` },
        ] as const).map((item) => (
          <Button key={item.id} size="sm" variant={tab === item.id ? 'primary' : 'outline'} onClick={() => setTab(item.id)}>
            {item.label}
          </Button>
        ))}
      </div>

      {tab === 'directory' ? (
        <div className="space-y-4">
          <div className="flex max-w-md gap-2">
            <Input
              id="hr-emp-search"
              aria-label="Search employees"
              placeholder="Search by name, code, or email…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <Button variant="outline" onClick={() => void loadData(orgId)} disabled={loading}>Search</Button>
          </div>
          <DataTable
            loading={loading}
            rows={employees}
            getRowId={(r) => r.id}
            columns={[
              { key: 'employeeCode', header: 'Code' },
              { key: 'name', header: 'Employee', cell: (r) => `${r.firstName} ${r.lastName ?? ''}`.trim() },
              { key: 'departmentName', header: 'Department', cell: (r) => r.departmentName ?? '—' },
              { key: 'designationName', header: 'Designation', cell: (r) => r.designationName ?? '—' },
              { key: 'employmentStatus', header: 'Status', cell: (r) => <Badge variant={r.employmentStatus === 'ACTIVE' ? 'success' : 'default'}>{r.employmentStatus}</Badge> },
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
            { key: 'attendanceDate', header: 'Date' },
            { key: 'firstCheckIn', header: 'Check In', cell: (r) => (r.firstCheckIn ? new Date(r.firstCheckIn).toLocaleTimeString() : '—') },
            { key: 'lastCheckOut', header: 'Check Out', cell: (r) => (r.lastCheckOut ? new Date(r.lastCheckOut).toLocaleTimeString() : '—') },
            { key: 'totalWorkMinutes', header: 'Worked', cell: (r) => `${Math.floor(r.totalWorkMinutes / 60)}h ${r.totalWorkMinutes % 60}m` },
            { key: 'attendanceStatus', header: 'Status', cell: (r) => <Badge variant={r.attendanceStatus === 'PRESENT' ? 'success' : 'warning'}>{r.attendanceStatus}</Badge> },
          ]}
        />
      ) : null}

      {tab === 'leaves' ? (
        <div className="space-y-6">
          {isManager ? (
            <Card>
              <CardContent className="space-y-3 p-5">
                <h2 className="text-base font-semibold">Pending Leave Approvals</h2>
                <DataTable
                  rows={pendingLeaves}
                  getRowId={(r) => r.id}
                  emptyState="No pending leave approvals."
                  columns={[
                    { key: 'employeeName', header: 'Employee', cell: (r) => r.employeeName ?? r.employeeCode ?? '—' },
                    { key: 'leaveTypeName', header: 'Type', cell: (r) => r.leaveTypeName ?? '—' },
                    { key: 'dates', header: 'Dates', cell: (r) => `${r.fromDate} → ${r.toDate} (${r.totalDays}d)` },
                    { key: 'reason', header: 'Reason', cell: (r) => r.reason ?? '—' },
                    {
                      key: 'actions',
                      header: 'Actions',
                      cell: (r) => (
                        <div className="flex gap-2">
                          <Button size="sm" disabled={busy} onClick={() => void handleLeaveDecision(r.id, 'approve')}>Approve</Button>
                          <Button size="sm" variant="outline" disabled={busy} onClick={() => void handleLeaveDecision(r.id, 'reject')}>Reject</Button>
                        </div>
                      ),
                    },
                  ]}
                />
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardContent className="space-y-3 p-5">
              <h2 className="text-base font-semibold">My Leave Requests</h2>
              <DataTable
                rows={myLeaves}
                getRowId={(r) => r.id}
                emptyState="No leave requests submitted."
                columns={[
                  { key: 'leaveTypeName', header: 'Type', cell: (r) => r.leaveTypeName ?? '—' },
                  { key: 'dates', header: 'Dates', cell: (r) => `${r.fromDate} → ${r.toDate}` },
                  { key: 'totalDays', header: 'Days' },
                  { key: 'approvalStatus', header: 'Status', cell: (r) => <Badge variant={r.approvalStatus === 'APPROVED' ? 'success' : r.approvalStatus === 'REJECTED' ? 'danger' : 'warning'}>{r.approvalStatus}</Badge> },
                ]}
              />
            </CardContent>
          </Card>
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
          <FormField label="Reason" htmlFor="leave-reason">
            <Textarea id="leave-reason" value={leaveForm.reason} onChange={(e) => setLeaveForm((p) => ({ ...p, reason: e.target.value }))} />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setApplyOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={busy}>{busy ? 'Submitting…' : 'Submit Request'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
