import { useEffect, useState, type FormEvent } from 'react';
import type { HrEmployeeSummary, MwDutyHandover, MwOperationalAssignment } from '@manacommunityapp/types';
import { Badge, Button, DataTable, EmptyState, FormField, Input, Modal, NotificationBanner, PageHeader, Select, Textarea } from '@manacommunityapp/ui-kit';
import { workforceApi } from './lib/api';
import { LoadProblemsBanner } from './lib/LoadProblemsBanner';
import { NO_PROBLEMS, trackLoads } from './lib/loadProblems';
import { PlusIcon } from './components/Icons';
import { StatusBadge } from './components/StatusBadge';
import { UnderlineTabs } from './components/UnderlineTabs';

export default function DutyHandoverPage({ orgId, isManager }: { orgId: number | null; isManager: boolean }) {
  const [tab, setTab] = useState<'handovers' | 'assignments'>('handovers');
  const [date, setDate] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [handovers, setHandovers] = useState<MwDutyHandover[]>([]);
  const [assignments, setAssignments] = useState<MwOperationalAssignment[]>([]);
  const [employees, setEmployees] = useState<HrEmployeeSummary[]>([]);
  const [scores, setScores] = useState<Record<number, number>>({});
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ handoverFromEmployeeId: '', handoverToEmployeeId: '', location: '', notes: '', pendingTasks: '', incidentFlag: false, incidentDesc: '' });
  const [loading, setLoading] = useState(false);
  const [problems, setProblems] = useState(NO_PROBLEMS);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  async function refresh() {
    if (!orgId) return;
    setLoading(true);
    try {
      const loads = trackLoads();
      const [hRes, aRes, empRes] = await Promise.all([
        loads.load('handovers', workforceApi.getHandovers(orgId, date || undefined), []),
        loads.load('assignments', workforceApi.getOperationalAssignments(orgId, undefined, statusFilter || undefined), []),
        workforceApi.getEmployees(orgId, { page: 0, size: 100 }).catch(() => null),
      ]);
      setHandovers(hRes);
      setAssignments(aRes);
      setEmployees(empRes?.content ?? []);
      setProblems(loads.problems());
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, [orgId, date, statusFilter]);

  async function handleCreateHandover(event: FormEvent) {
    event.preventDefault();
    if (!orgId) return;
    setBusy(true);
    setMessage(null);
    try {
      await workforceApi.createHandover(orgId, {
        handoverFromEmployeeId: form.handoverFromEmployeeId ? Number(form.handoverFromEmployeeId) : undefined,
        handoverToEmployeeId: form.handoverToEmployeeId ? Number(form.handoverToEmployeeId) : undefined,
        location: form.location || undefined,
        notes: form.notes || undefined,
        pendingTasks: form.pendingTasks || undefined,
        incidentFlag: form.incidentFlag,
        incidentDesc: form.incidentFlag ? form.incidentDesc : undefined,
      });
      setCreateOpen(false);
      setForm({ handoverFromEmployeeId: '', handoverToEmployeeId: '', location: '', notes: '', pendingTasks: '', incidentFlag: false, incidentDesc: '' });
      setMessage({ kind: 'success', text: 'Duty handover created.' });
      await refresh();
    } catch (cause) {
      setMessage({ kind: 'error', text: cause instanceof Error ? cause.message : 'Could not create handover.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleAck(handoverId: number) {
    if (!orgId) return;
    setBusy(true);
    setMessage(null);
    try {
      await workforceApi.acknowledgeHandover(orgId, handoverId);
      setMessage({ kind: 'success', text: 'Handover acknowledged.' });
      await refresh();
    } catch (cause) {
      setMessage({ kind: 'error', text: cause instanceof Error ? cause.message : 'Could not acknowledge handover.' });
    } finally {
      setBusy(false);
    }
  }

  if (!orgId) return <EmptyState title="Select an organisation" description="Choose an organisation to view duty handovers and operational assignments." />;

  async function runAction(request: () => Promise<unknown>) {
    setBusy(true);
    setMessage(null);
    try {
      await request();
      await refresh();
    } catch (cause) {
      setMessage({ kind: 'error', text: cause instanceof Error ? cause.message : 'Could not complete that action.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Duty Handover & Operational Assignments"
        description="Track shift handovers with incident escalation and operational tasks across Mana modules."
        actions={
          isManager ? (
            <Button leftIcon={<PlusIcon size={16} />} onClick={() => setCreateOpen(true)}>New Handover</Button>
          ) : undefined
        }
      />

      {message ? <NotificationBanner variant={message.kind} onDismiss={() => setMessage(null)}>{message.text}</NotificationBanner> : null}
      {loading ? null : <LoadProblemsBanner problems={problems} onRetry={() => void refresh()} />}

      <UnderlineTabs
        ariaLabel="Duty handover sections"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'handovers', label: 'Handovers', badge: handovers.length },
          { id: 'assignments', label: 'Operational Assignments', badge: assignments.length },
        ]}
      />

      {tab === 'handovers' ? (
        <div className="space-y-4">
          <div className="flex max-w-xs items-center gap-2">
            <Input id="handover-date" aria-label="Filter by date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            {date ? <Button variant="outline" onClick={() => setDate('')}>Clear</Button> : null}
          </div>
          <DataTable
            loading={loading}
            rows={handovers}
            getRowId={(r) => r.id}
            emptyState="No handovers recorded."
            columns={[
              { key: 'fromTo', header: 'From → To', cell: (r) => <span className="font-mono-num text-xs font-medium">Emp #{r.handoverFromId ?? '—'} → Emp #{r.handoverToId ?? '—'}</span> },
              { key: 'location', header: 'Location', cell: (r) => r.location ?? '—' },
              { key: 'incidentFlag', header: 'Incident', cell: (r) => (r.incidentFlag ? <StatusBadge status="INCIDENT" label="Incident" /> : <StatusBadge status="NONE" label="Normal" />) },
              { key: 'notes', header: 'Notes', cell: (r) => r.notes ?? '—' },
              {
                key: 'ack',
                header: 'Status',
                align: 'right',
                cell: (r) =>
                  r.acknowledged ? (
                    <StatusBadge status="ACKNOWLEDGED" label="Acknowledged" />
                  ) : (
                    <Button size="sm" disabled={busy} onClick={() => void handleAck(r.id)}>Acknowledge</Button>
                  ),
              },
            ]}
          />
        </div>
      ) : (
        <div className="space-y-4">
          <div className="max-w-xs">
            <Select id="assignment-status" aria-label="Filter status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All Statuses</option>
              <option value="ASSIGNED">Assigned</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="COMPLETED">Completed</option>
            </Select>
          </div>
          <DataTable
            loading={loading}
            rows={assignments}
            getRowId={(r) => r.id}
            emptyState="No operational assignments found."
            columns={[
              { key: 'sourceModule', header: 'Source Module', cell: (r) => <Badge variant="primary">{r.sourceModule}</Badge> },
              { key: 'assignmentType', header: 'Assignment Type', cell: (r) => r.assignmentType ?? 'TASK' },
              { key: 'employeeId', header: 'Employee', cell: (r) => <span className="font-mono-num text-xs">Emp #{r.employeeId}</span> },
              { key: 'status', header: 'Status', cell: (r) => <StatusBadge status={r.status} /> },
              {
                key: 'action',
                header: 'Action',
                align: 'right',
                cell: (r) =>
                  r.status === 'ASSIGNED' ? (
                    <Button size="sm" disabled={busy} onClick={() => void runAction(() => workforceApi.startOperationalAssignment(orgId, r.id))}>Start</Button>
                  ) : r.status === 'IN_PROGRESS' ? (
                    <div className="inline-flex items-center justify-end gap-2">
                      <select
                        aria-label={`Performance rating for assignment #${r.id}`}
                        className="h-8 rounded-md border border-[var(--border)] bg-[var(--card)] px-2 text-xs"
                        value={scores[r.id] ?? 5}
                        onChange={(e) => setScores((prev) => ({ ...prev, [r.id]: Number(e.target.value) }))}
                      >
                        {[5, 4, 3, 2, 1].map((n) => (
                          <option key={n} value={n}>{n}/5</option>
                        ))}
                      </select>
                      <Button size="sm" disabled={busy} onClick={() => void runAction(() => workforceApi.completeOperationalAssignment(orgId, r.id, scores[r.id] ?? 5))}>Complete</Button>
                    </div>
                  ) : '—',
              },
            ]}
          />
        </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="New Duty Handover">
        <form className="space-y-4" onSubmit={handleCreateHandover}>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label={employees.length ? 'From Employee' : 'From Employee ID'} htmlFor="ho-from">
              {employees.length ? (
                <Select id="ho-from" value={form.handoverFromEmployeeId} onChange={(e) => setForm((p) => ({ ...p, handoverFromEmployeeId: e.target.value }))}>
                  <option value="">Select employee (optional)</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={String(emp.id)}>
                      {[emp.firstName, emp.lastName].filter(Boolean).join(' ') || `Emp #${emp.id}`} (#{emp.employeeCode || emp.id})
                    </option>
                  ))}
                </Select>
              ) : (
                <Input id="ho-from" type="number" className="font-mono-num" value={form.handoverFromEmployeeId} onChange={(e) => setForm((p) => ({ ...p, handoverFromEmployeeId: e.target.value }))} />
              )}
            </FormField>
            <FormField label={employees.length ? 'To Employee' : 'To Employee ID'} htmlFor="ho-to">
              {employees.length ? (
                <Select id="ho-to" value={form.handoverToEmployeeId} onChange={(e) => setForm((p) => ({ ...p, handoverToEmployeeId: e.target.value }))}>
                  <option value="">Select employee (optional)</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={String(emp.id)}>
                      {[emp.firstName, emp.lastName].filter(Boolean).join(' ') || `Emp #${emp.id}`} (#{emp.employeeCode || emp.id})
                    </option>
                  ))}
                </Select>
              ) : (
                <Input id="ho-to" type="number" className="font-mono-num" value={form.handoverToEmployeeId} onChange={(e) => setForm((p) => ({ ...p, handoverToEmployeeId: e.target.value }))} />
              )}
            </FormField>
          </div>
          <FormField label="Location" htmlFor="ho-loc">
            <Input id="ho-loc" placeholder="e.g., Central Depot Bay 4" value={form.location} onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))} />
          </FormField>
          <FormField label="Handover Notes" htmlFor="ho-notes">
            <Textarea id="ho-notes" value={form.notes} onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))} />
          </FormField>
          <FormField label="Pending Tasks" htmlFor="ho-pending-tasks">
            <Textarea id="ho-pending-tasks" placeholder="Items to follow up on next shift" value={form.pendingTasks} onChange={(e) => setForm((p) => ({ ...p, pendingTasks: e.target.value }))} />
          </FormField>
          <label className="flex items-center gap-2 text-sm font-medium text-[var(--foreground)]">
            <input id="ho-incident" type="checkbox" className="h-4 w-4 rounded border-[var(--border)] text-[var(--primary)]" checked={form.incidentFlag} onChange={(e) => setForm((p) => ({ ...p, incidentFlag: e.target.checked }))} />
            Flag an incident during shift
          </label>
          {form.incidentFlag ? (
            <FormField label="Incident Description" htmlFor="ho-inc-desc">
              <Textarea id="ho-inc-desc" value={form.incidentDesc} onChange={(e) => setForm((p) => ({ ...p, incidentDesc: e.target.value }))} />
            </FormField>
          ) : null}
          <div className="flex justify-end gap-2 border-t border-[var(--border)] pt-3">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={busy}>Create Handover</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
