import { useEffect, useState, type FormEvent } from 'react';
import type { MwDutyHandover, MwOperationalAssignment } from '@manacommunityapp/types';
import { Badge, Button, DataTable, EmptyState, FormField, Input, Modal, NotificationBanner, PageHeader, Select, Textarea } from '@manacommunityapp/ui-kit';
import { workforceApi } from './lib/api';
import { LoadProblemsBanner } from './lib/LoadProblemsBanner';
import { NO_PROBLEMS, trackLoads } from './lib/loadProblems';

export default function DutyHandoverPage({ orgId, isManager }: { orgId: number | null; isManager: boolean }) {
  const [tab, setTab] = useState<'handovers' | 'assignments'>('handovers');
  const [date, setDate] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [handovers, setHandovers] = useState<MwDutyHandover[]>([]);
  const [assignments, setAssignments] = useState<MwOperationalAssignment[]>([]);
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
      const [hRes, aRes] = await Promise.all([
        loads.load('handovers', workforceApi.getHandovers(orgId, date || undefined), []),
        loads.load('assignments', workforceApi.getOperationalAssignments(orgId, undefined, statusFilter || undefined), []),
      ]);
      setHandovers(hRes);
      setAssignments(aRes);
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
        actions={isManager ? <Button onClick={() => setCreateOpen(true)}>New Handover</Button> : undefined}
      />
      {message ? <NotificationBanner variant={message.kind}>{message.text}</NotificationBanner> : null}
      {loading ? null : <LoadProblemsBanner problems={problems} onRetry={() => void refresh()} />}

      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant={tab === 'handovers' ? 'primary' : 'outline'} onClick={() => setTab('handovers')}>Handovers</Button>
        <Button size="sm" variant={tab === 'assignments' ? 'primary' : 'outline'} onClick={() => setTab('assignments')}>Operational Assignments</Button>
      </div>

      {tab === 'handovers' ? (
        <div className="space-y-4">
          <div className="flex max-w-xs gap-2">
            <Input id="handover-date" aria-label="Filter by date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            {date ? <Button variant="outline" onClick={() => setDate('')}>Clear</Button> : null}
          </div>
          <DataTable
            loading={loading}
            rows={handovers}
            getRowId={(r) => r.id}
            emptyState="No handovers recorded."
            columns={[
              { key: 'fromTo', header: 'From → To', cell: (r) => `Emp #${r.handoverFromId ?? '—'} → Emp #${r.handoverToId ?? '—'}` },
              { key: 'location', header: 'Location', cell: (r) => r.location ?? '—' },
              { key: 'incidentFlag', header: 'Incident', cell: (r) => (r.incidentFlag ? <Badge variant="danger">Incident</Badge> : <Badge variant="default">Normal</Badge>) },
              { key: 'notes', header: 'Notes', cell: (r) => r.notes ?? '—' },
              {
                key: 'ack',
                header: 'Status',
                cell: (r) =>
                  r.acknowledged ? (
                    <Badge variant="success">Acknowledged</Badge>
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
              { key: 'sourceModule', header: 'Module', cell: (r) => <Badge variant="default">{r.sourceModule}</Badge> },
              { key: 'assignmentType', header: 'Type', cell: (r) => r.assignmentType ?? 'TASK' },
              { key: 'employeeId', header: 'Employee', cell: (r) => `Emp #${r.employeeId}` },
              { key: 'status', header: 'Status', cell: (r) => <Badge variant={r.status === 'COMPLETED' ? 'success' : 'warning'}>{r.status}</Badge> },
              {
                key: 'action',
                header: 'Action',
                cell: (r) =>
                  r.status === 'ASSIGNED' ? (
                    <Button size="sm" disabled={busy} onClick={() => void runAction(() => workforceApi.startOperationalAssignment(orgId, r.id))}>Start</Button>
                  ) : r.status === 'IN_PROGRESS' ? (
                    <Button size="sm" disabled={busy} onClick={() => void runAction(() => workforceApi.completeOperationalAssignment(orgId, r.id, 5))}>Complete</Button>
                  ) : '—',
              },
            ]}
          />
        </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Duty Handover">
        <form className="space-y-4" onSubmit={handleCreateHandover}>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="From Employee ID" htmlFor="ho-from">
              <Input id="ho-from" type="number" value={form.handoverFromEmployeeId} onChange={(e) => setForm((p) => ({ ...p, handoverFromEmployeeId: e.target.value }))} />
            </FormField>
            <FormField label="To Employee ID" htmlFor="ho-to">
              <Input id="ho-to" type="number" value={form.handoverToEmployeeId} onChange={(e) => setForm((p) => ({ ...p, handoverToEmployeeId: e.target.value }))} />
            </FormField>
          </div>
          <FormField label="Location" htmlFor="ho-loc">
            <Input id="ho-loc" value={form.location} onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))} />
          </FormField>
          <FormField label="Notes" htmlFor="ho-notes">
            <Textarea id="ho-notes" value={form.notes} onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))} />
          </FormField>
          <label className="flex items-center gap-2 text-sm font-medium">
            <input id="ho-incident" type="checkbox" checked={form.incidentFlag} onChange={(e) => setForm((p) => ({ ...p, incidentFlag: e.target.checked }))} />
            Flag Incident
          </label>
          {form.incidentFlag ? (
            <FormField label="Incident Description" htmlFor="ho-inc-desc">
              <Textarea id="ho-inc-desc" value={form.incidentDesc} onChange={(e) => setForm((p) => ({ ...p, incidentDesc: e.target.value }))} />
            </FormField>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={busy}>Create</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
