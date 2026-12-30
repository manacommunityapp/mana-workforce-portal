import { useEffect, useState, type FormEvent } from 'react';
import type { MwForecastSummary } from '@manacommunityapp/types';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, DataTable, EmptyState, FormField, Input, Modal, NotificationBanner, PageHeader, Select, Spinner, StatCard } from '@manacommunityapp/ui-kit';
import { workforceApi } from './lib/api';
import { ForecastIcon, PlusIcon } from './components/Icons';

export default function ForecastingPage({ orgId, isManager }: { orgId: number | null; isManager: boolean }) {
  const [summary, setSummary] = useState<MwForecastSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [snapOpen, setSnapOpen] = useState(false);
  const [snapForm, setSnapForm] = useState({ weekStartDate: '', sourceModule: 'POOL', demandUnits: '10', fulfilledUnits: '8', avgPayRate: '500', workerCount: '5' });
  const [message, setMessage] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  async function refresh() {
    if (!orgId) return;
    setLoading(true);
    try {
      setSummary(await workforceApi.getForecastSummary(orgId));
    } catch (cause) {
      setMessage({ kind: 'error', text: cause instanceof Error ? cause.message : 'Failed to load forecasting summary.' });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, [orgId]);

  async function handleGenerate() {
    if (!orgId) return;
    setBusy(true);
    setMessage(null);
    try {
      await workforceApi.generateForecastProjections(orgId);
      setMessage({ kind: 'success', text: 'Workforce projections regenerated.' });
      await refresh();
    } catch (cause) {
      setMessage({ kind: 'error', text: cause instanceof Error ? cause.message : 'Could not generate projections.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleAddSnapshot(event: FormEvent) {
    event.preventDefault();
    if (!orgId || !snapForm.weekStartDate) return;
    setBusy(true);
    try {
      await workforceApi.addForecastSnapshot(orgId, {
        weekStartDate: snapForm.weekStartDate,
        sourceModule: snapForm.sourceModule,
        demandUnits: Number(snapForm.demandUnits),
        fulfilledUnits: Number(snapForm.fulfilledUnits),
        avgPayRate: snapForm.avgPayRate ? Number(snapForm.avgPayRate) : undefined,
        workerCount: Number(snapForm.workerCount),
      });
      setSnapOpen(false);
      setMessage({ kind: 'success', text: 'Snapshot saved.' });
      await refresh();
    } catch (cause) {
      setMessage({ kind: 'error', text: cause instanceof Error ? cause.message : 'Could not save snapshot.' });
    } finally {
      setBusy(false);
    }
  }

  if (!orgId) return <EmptyState title="Select an organisation" description="Choose an organisation to view workforce demand forecasts." />;
  if (loading && !summary) return <Spinner label="Loading workforce forecasts" />;

  const gapEntries = Object.entries(summary?.gapByModule ?? {});

  return (
    <div className="space-y-6">
      <PageHeader
        title="Workforce Forecasting"
        description="Rolling demand projections, staffing gap telemetry, and automated weekly snapshots."
        actions={
          isManager ? (
            <div className="flex flex-wrap gap-2.5">
              <Button variant="outline" leftIcon={<PlusIcon size={15} />} onClick={() => setSnapOpen(true)}>Add Snapshot</Button>
              <Button leftIcon={<ForecastIcon size={15} />} disabled={busy} onClick={() => void handleGenerate()}>Generate Projections</Button>
            </div>
          ) : undefined
        }
      />
      {message ? <NotificationBanner variant={message.kind} onDismiss={() => setMessage(null)}>{message.text}</NotificationBanner> : null}

      <div className="grid gap-4 sm:grid-cols-3">
        {gapEntries.length === 0 ? (
          <StatCard label="Unfulfilled Gap" value={<span className="font-mono-num">0</span>} icon={<ForecastIcon size={18} />} />
        ) : (
          gapEntries.map(([mod, gap]) => (
            <StatCard
              key={mod}
              label={`${mod} Gap`}
              value={<span className="font-mono-num">{gap}</span>}
              helper="Projected staffing shortfall"
              icon={<ForecastIcon size={18} />}
            />
          ))
        )}
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between gap-2">
          <CardTitle>Demand Projections ({summary?.config.horizonWeeks ?? 4}-week horizon)</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            rows={summary?.projections ?? []}
            getRowId={(r) => r.id}
            emptyState="No projections generated yet."
            columns={[
              { key: 'projectedWeek', header: 'Week Starting', cell: (r) => <span className="font-mono-num text-xs">{r.projectedWeek}</span> },
              { key: 'sourceModule', header: 'Module', cell: (r) => <Badge variant="primary">{r.sourceModule}</Badge> },
              { key: 'projectedDemand', header: 'Projected Demand', cell: (r) => <span className="font-mono-num font-semibold">{r.projectedDemand}</span> },
              {
                key: 'confidencePct',
                header: 'Confidence',
                cell: (r) => (
                  <Badge variant={r.confidencePct >= 70 ? 'success' : r.confidencePct >= 50 ? 'warning' : 'danger'} className="font-mono-num">
                    {r.confidencePct}%
                  </Badge>
                ),
              },
            ]}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Recent Weekly Snapshots</CardTitle></CardHeader>
        <CardContent>
          <DataTable
            rows={summary?.recentSnapshots ?? []}
            getRowId={(r) => r.id}
            emptyState="No snapshots recorded yet."
            columns={[
              { key: 'weekStartDate', header: 'Week', cell: (r) => <span className="font-mono-num text-xs">{r.weekStartDate}</span> },
              { key: 'sourceModule', header: 'Module' },
              { key: 'demandUnits', header: 'Demand', cell: (r) => <span className="font-mono-num text-xs">{r.demandUnits}</span> },
              { key: 'fulfilledUnits', header: 'Fulfilled', cell: (r) => <span className="font-mono-num text-xs">{r.fulfilledUnits}</span> },
              { key: 'workerCount', header: 'Workers', cell: (r) => <span className="font-mono-num text-xs">{r.workerCount}</span> },
            ]}
          />
        </CardContent>
      </Card>

      <Modal open={snapOpen} onClose={() => setSnapOpen(false)} title="Record Demand Snapshot">
        <form className="space-y-4" onSubmit={handleAddSnapshot}>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Week Start Date" htmlFor="snap-week" required>
              <Input id="snap-week" type="date" value={snapForm.weekStartDate} onChange={(e) => setSnapForm((p) => ({ ...p, weekStartDate: e.target.value }))} required />
            </FormField>
            <FormField label="Source Module" htmlFor="snap-module">
              <Select id="snap-module" value={snapForm.sourceModule} onChange={(e) => setSnapForm((p) => ({ ...p, sourceModule: e.target.value }))}>
                <option value="POOL">POOL</option>
                <option value="JOBS">JOBS</option>
                <option value="MANA_FRESH">MANA_FRESH</option>
              </Select>
            </FormField>
            <FormField label="Demand Units" htmlFor="snap-demand" required>
              <Input id="snap-demand" type="number" min="0" className="font-mono-num" value={snapForm.demandUnits} onChange={(e) => setSnapForm((p) => ({ ...p, demandUnits: e.target.value }))} required />
            </FormField>
            <FormField label="Fulfilled Units" htmlFor="snap-fulfilled" required>
              <Input id="snap-fulfilled" type="number" min="0" className="font-mono-num" value={snapForm.fulfilledUnits} onChange={(e) => setSnapForm((p) => ({ ...p, fulfilledUnits: e.target.value }))} required />
            </FormField>
            <FormField label="Avg Pay Rate (₹)" htmlFor="snap-rate">
              <Input id="snap-rate" type="number" min="0" step="0.01" className="font-mono-num" value={snapForm.avgPayRate} onChange={(e) => setSnapForm((p) => ({ ...p, avgPayRate: e.target.value }))} />
            </FormField>
            <FormField label="Worker Count" htmlFor="snap-workers" required>
              <Input id="snap-workers" type="number" min="0" className="font-mono-num" value={snapForm.workerCount} onChange={(e) => setSnapForm((p) => ({ ...p, workerCount: e.target.value }))} required />
            </FormField>
          </div>
          <div className="flex justify-end gap-2 border-t border-[var(--border)] pt-3">
            <Button type="button" variant="outline" onClick={() => setSnapOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={busy}>Save Snapshot</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
