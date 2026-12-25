import { useEffect, useState, type FormEvent } from 'react';
import type { MwFreshAssignment, MwIntegrationConfig, MwOperationalAssignment } from '@manacommunityapp/types';
import { Badge, Button, Card, CardContent, DataTable, EmptyState, FormField, Input, NotificationBanner, PageHeader, Spinner } from '@manacommunityapp/ui-kit';
import { workforceApi } from './lib/api';

export default function IntegrationsPage({ orgId, isManager }: { orgId: number | null; isManager: boolean }) {
  const [config, setConfig] = useState<MwIntegrationConfig | null>(null);
  const [deliveries, setDeliveries] = useState<MwFreshAssignment[]>([]);
  const [homesAssignments, setHomesAssignments] = useState<MwOperationalAssignment[]>([]);
  const [sportsAssignments, setSportsAssignments] = useState<MwOperationalAssignment[]>([]);
  const [pay, setPay] = useState({ baseDeliveryPay: '0', perKmRate: '0', onTimeBonus: '0' });
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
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
      <PageHeader title="Mana Ecosystem Integrations" description="Configure workforce dispatch and payout rules for Mana Fresh, Home Services, and Sports." />
      {message ? <NotificationBanner variant={message.kind}>{message.text}</NotificationBanner> : null}

      {config ? (
        <Card>
          <CardContent className="p-5">
            <form className="space-y-4" onSubmit={saveConfig}>
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="flex items-center gap-2 rounded-lg border border-[var(--border)] p-3 text-sm font-medium">
                  <input id="int-fresh" type="checkbox" disabled={!isManager} checked={config.freshEnabled} onChange={(e) => setConfig({ ...config, freshEnabled: e.target.checked })} />
                  Mana Fresh Delivery Workforce
                </label>
                <label className="flex items-center gap-2 rounded-lg border border-[var(--border)] p-3 text-sm font-medium">
                  <input id="int-homes" type="checkbox" disabled={!isManager} checked={config.homesEnabled} onChange={(e) => setConfig({ ...config, homesEnabled: e.target.checked })} />
                  Mana Home Services Technicians
                </label>
                <label className="flex items-center gap-2 rounded-lg border border-[var(--border)] p-3 text-sm font-medium">
                  <input id="int-sports" type="checkbox" disabled={!isManager} checked={config.sportsEnabled} onChange={(e) => setConfig({ ...config, sportsEnabled: e.target.checked })} />
                  Mana Sports Coaches &amp; Event Staff
                </label>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <FormField label="Base Delivery Pay (₹)" htmlFor="pay-base">
                  <Input id="pay-base" type="number" min="0" step="0.01" disabled={!isManager} value={pay.baseDeliveryPay} onChange={(e) => setPay((p) => ({ ...p, baseDeliveryPay: e.target.value }))} />
                </FormField>
                <FormField label="Per Km Rate (₹)" htmlFor="pay-km">
                  <Input id="pay-km" type="number" min="0" step="0.01" disabled={!isManager} value={pay.perKmRate} onChange={(e) => setPay((p) => ({ ...p, perKmRate: e.target.value }))} />
                </FormField>
                <FormField label="On-Time Bonus (₹)" htmlFor="pay-bonus">
                  <Input id="pay-bonus" type="number" min="0" step="0.01" disabled={!isManager} value={pay.onTimeBonus} onChange={(e) => setPay((p) => ({ ...p, onTimeBonus: e.target.value }))} />
                </FormField>
              </div>
              {isManager ? <Button type="submit" disabled={busy}>Save Configuration</Button> : null}
            </form>
          </CardContent>
        </Card>
      ) : null}

      {config?.freshEnabled ? (
        <DataTable
          rows={deliveries}
          getRowId={(r) => r.id}
          emptyState="No Mana Fresh deliveries recorded."
          columns={[
            { key: 'freshOrderId', header: 'Order' },
            { key: 'route', header: 'Route', cell: (r) => `${r.pickupLocation ?? '—'} → ${r.dropLocation ?? '—'}` },
            { key: 'totalIncentive', header: 'Incentive', cell: (r) => `₹${(r.totalIncentive ?? 0).toFixed(2)}` },
            { key: 'status', header: 'Status', cell: (r) => <Badge variant={r.operationalAssignment.status === 'COMPLETED' ? 'success' : 'warning'}>{r.operationalAssignment.status}</Badge> },
            {
              key: 'action',
              header: 'Action',
              cell: (r) =>
                r.operationalAssignment.status !== 'COMPLETED' ? (
                  <Button
                    size="sm"
                    disabled={busy}
                    onClick={() => void complete(workforceApi.completeFreshDelivery(orgId, r.id, r.estimatedKm ?? 1, true, 5))}
                  >
                    Mark Complete
                  </Button>
                ) : '—',
            },
          ]}
        />
      ) : null}

      {config?.homesEnabled ? (
        <Card>
          <CardContent className="space-y-3 p-5">
            <h2 className="text-base font-semibold">Mana Home Services Assignments</h2>
            <DataTable
              rows={homesAssignments}
              getRowId={(r) => r.id}
              emptyState="No Mana Home Services assignments recorded."
              columns={[
                { key: 'sourceRefId', header: 'Booking Ref', cell: (r) => `#${r.sourceRefId}` },
                { key: 'assignmentType', header: 'Type', cell: (r) => r.assignmentType ?? 'SERVICE_JOB' },
                { key: 'employeeId', header: 'Technician', cell: (r) => `Emp #${r.employeeId}` },
                { key: 'status', header: 'Status', cell: (r) => <Badge variant={r.status === 'COMPLETED' ? 'success' : 'warning'}>{r.status}</Badge> },
                {
                  key: 'action',
                  header: 'Action',
                  cell: (r) =>
                    r.status !== 'COMPLETED' ? (
                      <Button size="sm" disabled={busy} onClick={() => void complete(workforceApi.completeHomesAssignment(orgId, r.id, 5))}>
                        Mark Complete
                      </Button>
                    ) : '—',
                },
              ]}
            />
          </CardContent>
        </Card>
      ) : null}

      {config?.sportsEnabled ? (
        <Card>
          <CardContent className="space-y-3 p-5">
            <h2 className="text-base font-semibold">Mana Sports Staffing Assignments</h2>
            <DataTable
              rows={sportsAssignments}
              getRowId={(r) => r.id}
              emptyState="No Mana Sports assignments recorded."
              columns={[
                { key: 'sourceRefId', header: 'Event / Session Ref', cell: (r) => `#${r.sourceRefId}` },
                { key: 'assignmentType', header: 'Role', cell: (r) => r.assignmentType ?? 'EVENT_STAFF' },
                { key: 'employeeId', header: 'Staff', cell: (r) => `Emp #${r.employeeId}` },
                { key: 'status', header: 'Status', cell: (r) => <Badge variant={r.status === 'COMPLETED' ? 'success' : 'warning'}>{r.status}</Badge> },
                {
                  key: 'action',
                  header: 'Action',
                  cell: (r) =>
                    r.status !== 'COMPLETED' ? (
                      <Button size="sm" disabled={busy} onClick={() => void complete(workforceApi.completeSportsAssignment(orgId, r.id, 5))}>
                        Mark Complete
                      </Button>
                    ) : '—',
                },
              ]}
            />
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
