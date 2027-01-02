import { useEffect, useState, type FormEvent } from 'react';
import type { MwFreshAssignment, MwIntegrationConfig, MwOperationalAssignment } from '@manacommunityapp/types';
import { Button, Card, CardContent, CardHeader, CardTitle, DataTable, EmptyState, FormField, Input, NotificationBanner, PageHeader, Spinner } from '@manacommunityapp/ui-kit';
import { workforceApi } from './lib/api';
import { StatusBadge } from './components/StatusBadge';

export default function IntegrationsPage({ orgId, isManager }: { orgId: number | null; isManager: boolean }) {
  const [config, setConfig] = useState<MwIntegrationConfig | null>(null);
  const [deliveries, setDeliveries] = useState<MwFreshAssignment[]>([]);
  const [homesAssignments, setHomesAssignments] = useState<MwOperationalAssignment[]>([]);
  const [sportsAssignments, setSportsAssignments] = useState<MwOperationalAssignment[]>([]);
  const [pay, setPay] = useState({ baseDeliveryPay: '0', perKmRate: '0', onTimeBonus: '0' });
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [scores, setScores] = useState<Record<string, number>>({});
  const [message, setMessage] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  async function refresh() {
    if (!orgId) return;
    setLoading(true);
    try {
      const cfg = await workforceApi.getIntegrationConfig(orgId);
      setConfig(cfg);
      setPay({
        baseDeliveryPay: String(cfg.baseDeliveryPay ?? 0),
        perKmRate: String(cfg.perKmRate ?? 0),
        onTimeBonus: String(cfg.onTimeBonus ?? 0),
      });
      const [freshRes, homesRes, sportsRes] = await Promise.all([
        cfg.freshEnabled ? workforceApi.getFreshDeliveries(orgId) : Promise.resolve([]),
        cfg.homesEnabled ? workforceApi.getHomesAssignments(orgId) : Promise.resolve([]),
        cfg.sportsEnabled ? workforceApi.getSportsAssignments(orgId) : Promise.resolve([]),
      ]);
      setDeliveries(freshRes);
      setHomesAssignments(homesRes);
      setSportsAssignments(sportsRes);
    } catch (cause) {
      setMessage({ kind: 'error', text: cause instanceof Error ? cause.message : 'Failed to load integration config.' });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, [orgId]);

  async function saveConfig(event: FormEvent) {
    event.preventDefault();
    if (!orgId || !config) return;
    setBusy(true);
    setMessage(null);
    try {
      await workforceApi.updateIntegrationConfig(orgId, {
        freshEnabled: config.freshEnabled,
        homesEnabled: config.homesEnabled,
        sportsEnabled: config.sportsEnabled,
        baseDeliveryPay: Number(pay.baseDeliveryPay),
        perKmRate: Number(pay.perKmRate),
        onTimeBonus: Number(pay.onTimeBonus),
      });
      setMessage({ kind: 'success', text: 'Integration settings saved.' });
      await refresh();
    } catch (cause) {
      setMessage({ kind: 'error', text: cause instanceof Error ? cause.message : 'Could not save integration settings.' });
    } finally {
      setBusy(false);
    }
  }

  async function complete(action: Promise<unknown>) {
    setBusy(true);
    setMessage(null);
    try {
      await action;
      await refresh();
    } catch (cause) {
      setMessage({ kind: 'error', text: cause instanceof Error ? cause.message : 'Could not mark the assignment complete.' });
    } finally {
      setBusy(false);
    }
  }

  if (!orgId) return <EmptyState title="Select an organisation" description="Choose an organisation to manage ecosystem integrations." />;
  if (loading && !config) return <Spinner label="Loading integration settings" />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mana Ecosystem Integrations"
        description="Configure workforce dispatch and payout rules for Mana Fresh, Home Services, and Sports."
        actions={
          isManager && config ? (
            <Button type="submit" form="integrations-config-form" disabled={busy}>
              Save Configuration
            </Button>
          ) : undefined
        }
      />
      {message ? <NotificationBanner variant={message.kind} onDismiss={() => setMessage(null)}>{message.text}</NotificationBanner> : null}

      {config ? (
        <Card>
          <CardHeader><CardTitle>Connected Mana Services &amp; Payout Rules</CardTitle></CardHeader>
          <CardContent>
            <form id="integrations-config-form" className="space-y-5" onSubmit={saveConfig}>
              <div className="grid gap-3 md:grid-cols-3">
                <label className="flex items-start gap-3 rounded-lg border border-[var(--border)] bg-[var(--muted)] p-4 text-sm">
                  <input id="int-fresh" type="checkbox" className="mt-0.5 h-4 w-4 rounded border-[var(--border)] text-[var(--primary)]" disabled={!isManager} checked={config.freshEnabled} onChange={(e) => setConfig({ ...config, freshEnabled: e.target.checked })} />
                  <div>
                    <span className="block font-semibold text-[var(--foreground)]">Mana Fresh Delivery Workforce</span>
                    <span className="text-xs text-[var(--muted-foreground)]">Order dispatch &amp; route incentives</span>
                  </div>
                </label>
                <label className="flex items-start gap-3 rounded-lg border border-[var(--border)] bg-[var(--muted)] p-4 text-sm">
                  <input id="int-homes" type="checkbox" className="mt-0.5 h-4 w-4 rounded border-[var(--border)] text-[var(--primary)]" disabled={!isManager} checked={config.homesEnabled} onChange={(e) => setConfig({ ...config, homesEnabled: e.target.checked })} />
                  <div>
                    <span className="block font-semibold text-[var(--foreground)]">Mana Home Services Technicians</span>
                    <span className="text-xs text-[var(--muted-foreground)]">Maintenance &amp; repair bookings</span>
                  </div>
                </label>
                <label className="flex items-start gap-3 rounded-lg border border-[var(--border)] bg-[var(--muted)] p-4 text-sm">
                  <input id="int-sports" type="checkbox" className="mt-0.5 h-4 w-4 rounded border-[var(--border)] text-[var(--primary)]" disabled={!isManager} checked={config.sportsEnabled} onChange={(e) => setConfig({ ...config, sportsEnabled: e.target.checked })} />
                  <div>
                    <span className="block font-semibold text-[var(--foreground)]">Mana Sports Coaches &amp; Event Staff</span>
                    <span className="text-xs text-[var(--muted-foreground)]">Facility stewards &amp; coaches</span>
                  </div>
                </label>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <FormField label="Base Delivery Pay (₹)" htmlFor="pay-base">
                  <Input id="pay-base" type="number" min="0" step="0.01" className="font-mono-num" disabled={!isManager} value={pay.baseDeliveryPay} onChange={(e) => setPay((p) => ({ ...p, baseDeliveryPay: e.target.value }))} />
                </FormField>
                <FormField label="Per Km Rate (₹)" htmlFor="pay-km">
                  <Input id="pay-km" type="number" min="0" step="0.01" className="font-mono-num" disabled={!isManager} value={pay.perKmRate} onChange={(e) => setPay((p) => ({ ...p, perKmRate: e.target.value }))} />
                </FormField>
                <FormField label="On-Time Bonus (₹)" htmlFor="pay-bonus">
                  <Input id="pay-bonus" type="number" min="0" step="0.01" className="font-mono-num" disabled={!isManager} value={pay.onTimeBonus} onChange={(e) => setPay((p) => ({ ...p, onTimeBonus: e.target.value }))} />
                </FormField>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {config?.freshEnabled ? (
        <Card>
          <CardHeader><CardTitle>Mana Fresh Deliveries</CardTitle></CardHeader>
          <CardContent>
            <DataTable
              rows={deliveries}
              getRowId={(r) => r.id}
              emptyState="No Mana Fresh deliveries recorded."
              columns={[
                { key: 'freshOrderId', header: 'Order', cell: (r) => <span className="font-mono-num text-xs">{r.freshOrderId}</span> },
                { key: 'route', header: 'Route', cell: (r) => `${r.pickupLocation ?? '—'} → ${r.dropLocation ?? '—'}` },
                { key: 'totalIncentive', header: 'Incentive', cell: (r) => <span className="font-mono-num text-xs font-semibold">₹{(r.totalIncentive ?? 0).toFixed(2)}</span> },
                { key: 'status', header: 'Status', cell: (r) => <StatusBadge status={r.operationalAssignment.status} /> },
                {
                  key: 'action',
                  header: 'Action',
                  align: 'right',
                  cell: (r) =>
                    r.operationalAssignment.status !== 'COMPLETED' ? (
                      <div className="inline-flex items-center justify-end gap-2">
                        <select
                          aria-label={`Delivery rating for #${r.id}`}
                          className="h-8 rounded-md border border-[var(--border)] bg-[var(--card)] px-2 text-xs"
                          value={scores[`fresh-${r.id}`] ?? 5}
                          onChange={(e) => setScores((prev) => ({ ...prev, [`fresh-${r.id}`]: Number(e.target.value) }))}
                        >
                          {[5, 4, 3, 2, 1].map((n) => (
                            <option key={n} value={n}>{n}/5</option>
                          ))}
                        </select>
                        <Button
                          size="sm"
                          disabled={busy}
                          onClick={() => void complete(workforceApi.completeFreshDelivery(orgId, r.id, r.estimatedKm ?? 1, true, scores[`fresh-${r.id}`] ?? 5))}
                        >
                          Mark Complete
                        </Button>
                      </div>
                    ) : '—',
                },
              ]}
            />
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        {config?.homesEnabled ? (
          <Card>
            <CardHeader><CardTitle>Mana Home Services Assignments</CardTitle></CardHeader>
            <CardContent>
              <DataTable
                rows={homesAssignments}
                getRowId={(r) => r.id}
                emptyState="No Mana Home Services assignments recorded."
                columns={[
                  { key: 'sourceRefId', header: 'Booking', cell: (r) => <span className="font-mono-num text-xs">#{r.sourceRefId}</span> },
                  { key: 'assignmentType', header: 'Type', cell: (r) => r.assignmentType ?? 'SERVICE_JOB' },
                  { key: 'employeeId', header: 'Technician', cell: (r) => <span className="font-mono-num text-xs">Emp #{r.employeeId}</span> },
                  { key: 'status', header: 'Status', cell: (r) => <StatusBadge status={r.status} /> },
                  {
                    key: 'action',
                    header: 'Action',
                    align: 'right',
                    cell: (r) =>
                      r.status !== 'COMPLETED' ? (
                        <div className="inline-flex items-center justify-end gap-2">
                          <select
                            aria-label={`Home service rating for #${r.id}`}
                            className="h-8 rounded-md border border-[var(--border)] bg-[var(--card)] px-2 text-xs"
                            value={scores[`homes-${r.id}`] ?? 5}
                            onChange={(e) => setScores((prev) => ({ ...prev, [`homes-${r.id}`]: Number(e.target.value) }))}
                          >
                            {[5, 4, 3, 2, 1].map((n) => (
                              <option key={n} value={n}>{n}/5</option>
                            ))}
                          </select>
                          <Button size="sm" disabled={busy} onClick={() => void complete(workforceApi.completeHomesAssignment(orgId, r.id, scores[`homes-${r.id}`] ?? 5))}>
                            Complete
                          </Button>
                        </div>
                      ) : '—',
                  },
                ]}
              />
            </CardContent>
          </Card>
        ) : null}

        {config?.sportsEnabled ? (
          <Card>
            <CardHeader><CardTitle>Mana Sports Staffing Assignments</CardTitle></CardHeader>
            <CardContent>
              <DataTable
                rows={sportsAssignments}
                getRowId={(r) => r.id}
                emptyState="No Mana Sports assignments recorded."
                columns={[
                  { key: 'sourceRefId', header: 'Event', cell: (r) => <span className="font-mono-num text-xs">#{r.sourceRefId}</span> },
                  { key: 'assignmentType', header: 'Role', cell: (r) => r.assignmentType ?? 'EVENT_STAFF' },
                  { key: 'employeeId', header: 'Staff', cell: (r) => <span className="font-mono-num text-xs">Emp #{r.employeeId}</span> },
                  { key: 'status', header: 'Status', cell: (r) => <StatusBadge status={r.status} /> },
                  {
                    key: 'action',
                    header: 'Action',
                    align: 'right',
                    cell: (r) =>
                      r.status !== 'COMPLETED' ? (
                        <div className="inline-flex items-center justify-end gap-2">
                          <select
                            aria-label={`Sports staffing rating for #${r.id}`}
                            className="h-8 rounded-md border border-[var(--border)] bg-[var(--card)] px-2 text-xs"
                            value={scores[`sports-${r.id}`] ?? 5}
                            onChange={(e) => setScores((prev) => ({ ...prev, [`sports-${r.id}`]: Number(e.target.value) }))}
                          >
                            {[5, 4, 3, 2, 1].map((n) => (
                              <option key={n} value={n}>{n}/5</option>
                            ))}
                          </select>
                          <Button size="sm" disabled={busy} onClick={() => void complete(workforceApi.completeSportsAssignment(orgId, r.id, scores[`sports-${r.id}`] ?? 5))}>
                            Complete
                          </Button>
                        </div>
                      ) : '—',
                  },
                ]}
              />
            </CardContent>
          </Card>
        ) : null}
      </div>
    </div>
  );
}
