import { useEffect, useState, type FormEvent } from 'react';
import type { MwPoolApplication, MwPoolListing } from '@manacommunityapp/types';
import { Badge, Button, Card, CardContent, DataTable, FormField, Input, Modal, NotificationBanner, PageHeader, Select, Textarea } from '@manacommunityapp/ui-kit';
import { workforceApi } from './lib/api';
import { LoadProblemsBanner } from './lib/LoadProblemsBanner';
import { NO_PROBLEMS, trackLoads } from './lib/loadProblems';

export default function WorkforcePoolPage({ orgId, isManager }: { orgId: number | null; isManager: boolean }) {
  const [tab, setTab] = useState<'browse' | 'org' | 'post'>('browse');
  const [openShifts, setOpenShifts] = useState<MwPoolListing[]>([]);
  const [myApps, setMyApps] = useState<MwPoolApplication[]>([]);
  const [orgListings, setOrgListings] = useState<MwPoolListing[]>([]);
  const [selectedListing, setSelectedListing] = useState<MwPoolListing | null>(null);
  const [applicants, setApplicants] = useState<MwPoolApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [problems, setProblems] = useState(NO_PROBLEMS);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [form, setForm] = useState({
    title: '', shiftDate: '', shiftStart: '09:00', shiftEnd: '17:00', location: '', payRate: '', payType: 'HOURLY', maxWorkers: '1', requiredSkills: '', description: '',
  });

  async function refresh() {
    setLoading(true);
    try {
      const loads = trackLoads();
      const [browseRes, myAppsRes, orgRes] = await Promise.all([
        loads.load('open shifts', workforceApi.browseOpenPoolListings(orgId ?? undefined), []),
        loads.load('your applications', workforceApi.getMyPoolApplications(), []),
        orgId ? loads.load('your organisation’s shifts', workforceApi.getPoolListings(orgId), []) : Promise.resolve([]),
      ]);
      setOpenShifts(browseRes);
      setMyApps(myAppsRes);
      setOrgListings(orgRes);
      setProblems(loads.problems());
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, [orgId]);

  async function openApplicants(listing: MwPoolListing) {
    if (!orgId) return;
    setSelectedListing(listing);
    const apps = await workforceApi.getPoolListingApplications(orgId, listing.id).catch((cause: unknown) => { setMessage({ kind: 'error', text: cause instanceof Error ? cause.message : 'Could not load the applicants.' }); return []; });
    setApplicants(apps);
  }

  async function handleRespond(appId: number, decision: 'ACCEPTED' | 'REJECTED') {
    if (!orgId || !selectedListing) return;
    setBusy(true);
    try {
      await workforceApi.respondToPoolApplication(orgId, appId, decision);
      await openApplicants(selectedListing);
      await refresh();
    } catch (cause) {
      setMessage({ kind: 'error', text: cause instanceof Error ? cause.message : 'Could not update application.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleConsent(appId: number) {
    setBusy(true);
    setMessage(null);
    try {
      const contract = await workforceApi.getPoolContractByApplication(appId);
      await workforceApi.consentToPoolContract(contract.id, `web-consent-${contract.id}-${appId}`);
      setMessage({ kind: 'success', text: 'Engagement consent recorded.' });
      await refresh();
    } catch (cause) {
      setMessage({ kind: 'error', text: cause instanceof Error ? cause.message : 'Could not record consent.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateShift(event: FormEvent) {
    event.preventDefault();
    if (!orgId) return;
    setBusy(true);
    setMessage(null);
    try {
      await workforceApi.createPoolListing(orgId, {
        title: form.title,
        shiftDate: form.shiftDate,
        shiftStart: form.shiftStart,
        shiftEnd: form.shiftEnd,
        location: form.location || undefined,
        payRate: form.payRate ? Number(form.payRate) : undefined,
        payType: form.payType as MwPoolListing['payType'],
        maxWorkers: Number(form.maxWorkers),
        requiredSkills: form.requiredSkills || undefined,
        description: form.description || undefined,
      });
      setForm({ title: '', shiftDate: '', shiftStart: '09:00', shiftEnd: '17:00', location: '', payRate: '', payType: 'HOURLY', maxWorkers: '1', requiredSkills: '', description: '' });
      setMessage({ kind: 'success', text: 'Pool shift listing posted.' });
      setTab('org');
      await refresh();
    } catch (cause) {
      setMessage({ kind: 'error', text: cause instanceof Error ? cause.message : 'Could not post shift.' });
    } finally {
      setBusy(false);
    }
  }

  const appliedIds = new Set(myApps.map((a) => a.listingId));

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
      <PageHeader title="Workforce Pool" description="Cross-community shift marketplace, temporary staffing, and worker consent contracts." />
      {message ? <NotificationBanner variant={message.kind}>{message.text}</NotificationBanner> : null}
      {loading ? null : <LoadProblemsBanner problems={problems} onRetry={() => void refresh()} />}

      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant={tab === 'browse' ? 'primary' : 'outline'} onClick={() => setTab('browse')}>Browse Open Shifts</Button>
        {orgId ? <Button size="sm" variant={tab === 'org' ? 'primary' : 'outline'} onClick={() => setTab('org')}>Organisation Shifts</Button> : null}
        {orgId && isManager ? <Button size="sm" variant={tab === 'post' ? 'primary' : 'outline'} onClick={() => setTab('post')}>Post Shift</Button> : null}
      </div>

      {tab === 'browse' ? (
        <div className="space-y-6">
          <DataTable
            loading={loading}
            rows={openShifts}
            getRowId={(r) => r.id}
            emptyState="No open shifts available."
            columns={[
              { key: 'title', header: 'Shift' },
              { key: 'shiftDate', header: 'Date' },
              { key: 'time', header: 'Time', cell: (r) => `${r.shiftStart}–${r.shiftEnd}` },
              { key: 'payRate', header: 'Pay', cell: (r) => (r.payRate ? `₹${r.payRate} (${r.payType})` : '—') },
              { key: 'slots', header: 'Filled', cell: (r) => `${r.acceptedCount}/${r.maxWorkers}` },
              {
                key: 'action',
                header: 'Action',
                cell: (r) =>
                  appliedIds.has(r.id) ? (
                    <Badge variant="success">Applied</Badge>
                  ) : (
                    <Button size="sm" disabled={busy} onClick={() => void runAction(() => workforceApi.applyToPoolListing(r.id))}>Apply</Button>
                  ),
              },
            ]}
          />
          <Card>
            <CardContent className="space-y-3 p-5">
              <h2 className="text-base font-semibold">My Pool Applications</h2>
              <DataTable
                rows={myApps}
                getRowId={(r) => r.id}
                emptyState="No pool applications yet."
                columns={[
                  { key: 'listingId', header: 'Listing', cell: (r) => `#${r.listingId}` },
                  { key: 'status', header: 'Status', cell: (r) => <Badge variant={r.status === 'ACCEPTED' ? 'success' : r.status === 'REJECTED' ? 'danger' : 'warning'}>{r.status}</Badge> },
                  {
                    key: 'consent',
                    header: 'Contract',
                    cell: (r) =>
                      r.status === 'ACCEPTED' ? (
                        <Button size="sm" disabled={busy} onClick={() => void handleConsent(r.id)}>Consent to Contract</Button>
                      ) : '—',
                  },
                ]}
              />
            </CardContent>
          </Card>
        </div>
      ) : null}

      {tab === 'org' ? (
        <DataTable
          loading={loading}
          rows={orgListings}
          getRowId={(r) => r.id}
          emptyState="No organisation pool shifts posted."
          columns={[
            { key: 'title', header: 'Title' },
            { key: 'shiftDate', header: 'Date' },
            { key: 'slots', header: 'Workers', cell: (r) => `${r.acceptedCount}/${r.maxWorkers}` },
            { key: 'status', header: 'Status', cell: (r) => <Badge variant={r.status === 'OPEN' ? 'success' : 'default'}>{r.status}</Badge> },
            {
              key: 'actions',
              header: 'Manage',
              cell: (r) => (
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => void openApplicants(r)}>Applicants</Button>
                  {isManager && r.status !== 'CLOSED' ? (
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => void runAction(() => workforceApi.closePoolListing(orgId!, r.id))}>Close</Button>
                  ) : null}
                </div>
              ),
            },
          ]}
        />
      ) : null}

      {tab === 'post' ? (
        <Card>
          <CardContent className="p-5">
            <form className="space-y-4" onSubmit={handleCreateShift}>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField label="Shift Title" htmlFor="pool-title" required>
                  <Input id="pool-title" value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} required />
                </FormField>
                <FormField label="Shift Date" htmlFor="pool-date" required>
                  <Input id="pool-date" type="date" value={form.shiftDate} onChange={(e) => setForm((p) => ({ ...p, shiftDate: e.target.value }))} required />
                </FormField>
                <FormField label="Start Time" htmlFor="pool-start" required>
                  <Input id="pool-start" type="time" value={form.shiftStart} onChange={(e) => setForm((p) => ({ ...p, shiftStart: e.target.value }))} required />
                </FormField>
                <FormField label="End Time" htmlFor="pool-end" required>
                  <Input id="pool-end" type="time" value={form.shiftEnd} onChange={(e) => setForm((p) => ({ ...p, shiftEnd: e.target.value }))} required />
                </FormField>
                <FormField label="Pay Rate (₹)" htmlFor="pool-pay">
                  <Input id="pool-pay" type="number" min="1" step="0.01" value={form.payRate} onChange={(e) => setForm((p) => ({ ...p, payRate: e.target.value }))} />
                </FormField>
                <FormField label="Pay Type" htmlFor="pool-pay-type">
                  <Select id="pool-pay-type" value={form.payType} onChange={(e) => setForm((p) => ({ ...p, payType: e.target.value }))}>
                    <option value="HOURLY">Hourly</option>
                    <option value="DAILY">Daily</option>
                    <option value="FIXED">Fixed</option>
                  </Select>
                </FormField>
                <FormField label="Max Workers" htmlFor="pool-workers" required>
                  <Input id="pool-workers" type="number" min="1" value={form.maxWorkers} onChange={(e) => setForm((p) => ({ ...p, maxWorkers: e.target.value }))} required />
                </FormField>
                <FormField label="Location" htmlFor="pool-loc">
                  <Input id="pool-loc" value={form.location} onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))} />
                </FormField>
              </div>
              <FormField label="Description" htmlFor="pool-desc">
                <Textarea id="pool-desc" value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} />
              </FormField>
              <Button type="submit" disabled={busy}>{busy ? 'Posting…' : 'Post Shift'}</Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Modal open={Boolean(selectedListing)} onClose={() => setSelectedListing(null)} title={`Applicants — ${selectedListing?.title ?? ''}`}>
        <DataTable
          rows={applicants}
          getRowId={(r) => r.id}
          emptyState="No applicants yet."
          columns={[
            { key: 'manaUserId', header: 'Worker', cell: (r) => `Worker #${r.manaUserId}` },
            { key: 'status', header: 'Status', cell: (r) => <Badge variant={r.status === 'ACCEPTED' ? 'success' : r.status === 'REJECTED' ? 'danger' : 'warning'}>{r.status}</Badge> },
            {
              key: 'actions',
              header: 'Actions',
              cell: (r) =>
                isManager && r.status === 'APPLIED' ? (
                  <div className="flex gap-2">
                    <Button size="sm" disabled={busy} onClick={() => void handleRespond(r.id, 'ACCEPTED')}>Accept</Button>
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => void handleRespond(r.id, 'REJECTED')}>Reject</Button>
                  </div>
                ) : '—',
            },
          ]}
        />
      </Modal>
    </div>
  );
}
