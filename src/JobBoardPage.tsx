import { useEffect, useState, type FormEvent } from 'react';
import { createAutomationApi, createNodApi, NOD_PORTAL_PROFILES } from '@manacommunityapp/api-sdk';
import type { MwJobApplication, MwJobListing } from '@manacommunityapp/types';
import { Button, DataTable, FormField, Input, Modal, NodControlPanel, NotificationBanner, PageHeader, Select, Textarea } from '@manacommunityapp/ui-kit';
import { workforceApi } from './lib/api';
import { LoadProblemsBanner } from './lib/LoadProblemsBanner';
import { NO_PROBLEMS, trackLoads } from './lib/loadProblems';
import { PlusIcon, SearchIcon } from './components/Icons';
import { StatusBadge } from './components/StatusBadge';
import { UnderlineTabs, type UnderlineTabItem } from './components/UnderlineTabs';

const automationApi = createAutomationApi();
const nodApi = createNodApi({ portal: 'workforce' });
const nodProfile = NOD_PORTAL_PROFILES.workforce;
type JobTab = 'board' | 'myapps' | 'manage';

export default function JobBoardPage({ orgId, isManager }: { orgId: number | null; isManager: boolean }) {
  const [tab, setTab] = useState<JobTab>('board');
  const [search, setSearch] = useState('');
  const [jobs, setJobs] = useState<MwJobListing[]>([]);
  const [myApps, setMyApps] = useState<MwJobApplication[]>([]);
  const [orgJobs, setOrgJobs] = useState<MwJobListing[]>([]);
  const [selectedJob, setSelectedJob] = useState<MwJobListing | null>(null);
  const [applicants, setApplicants] = useState<MwJobApplication[]>([]);
  const [applyTarget, setApplyTarget] = useState<MwJobListing | null>(null);
  const [coverNote, setCoverNote] = useState('');
  const [postOpen, setPostOpen] = useState(false);
  const [form, setForm] = useState({ title: '', employmentType: 'FULL_TIME', location: '', salaryMin: '', salaryMax: '', requiredSkills: '', description: '' });
  const [loading, setLoading] = useState(true);
  const [problems, setProblems] = useState(NO_PROBLEMS);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [aiInsight, setAiInsight] = useState('');

  async function refresh() {
    setLoading(true);
    try {
      const loads = trackLoads();
      const [boardRes, appsRes, orgRes] = await Promise.all([
        loads.load('open jobs', workforceApi.getCommunityJobs(search.trim() || undefined), []),
        loads.load('your applications', workforceApi.getMyJobApplications(), []),
        orgId ? loads.load('your organisation’s jobs', workforceApi.getOrgJobListings(orgId), []) : Promise.resolve([]),
      ]);
      setJobs(boardRes);
      setMyApps(appsRes);
      setOrgJobs(orgRes);
      setProblems(loads.problems());
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, [orgId]);

  async function submitApply(event: FormEvent) {
    event.preventDefault();
    if (!applyTarget) return;
    setBusy(true);
    setMessage(null);
    try {
      await workforceApi.applyToJob(applyTarget.id, coverNote.trim() || undefined);
      setApplyTarget(null);
      setCoverNote('');
      setMessage({ kind: 'success', text: 'Application submitted.' });
      await refresh();
    } catch (cause) {
      setMessage({ kind: 'error', text: cause instanceof Error ? cause.message : 'Failed to apply.' });
    } finally {
      setBusy(false);
    }
  }

  async function submitJob(event: FormEvent) {
    event.preventDefault();
    if (!orgId) return;
    setBusy(true);
    try {
      await workforceApi.createJobListing(orgId, {
        title: form.title,
        employmentType: form.employmentType,
        location: form.location || undefined,
        salaryMin: form.salaryMin ? Number(form.salaryMin) : undefined,
        salaryMax: form.salaryMax ? Number(form.salaryMax) : undefined,
        requiredSkills: form.requiredSkills || undefined,
        description: form.description || undefined,
      });
      setPostOpen(false);
      setForm({ title: '', employmentType: 'FULL_TIME', location: '', salaryMin: '', salaryMax: '', requiredSkills: '', description: '' });
      setMessage({ kind: 'success', text: 'Job listing created.' });
      await refresh();
    } catch (cause) {
      setMessage({ kind: 'error', text: cause instanceof Error ? cause.message : 'Could not create job.' });
    } finally {
      setBusy(false);
    }
  }

  async function viewApplicants(job: MwJobListing) {
    if (!orgId) return;
    setSelectedJob(job);
    const list = await workforceApi.getJobApplications(orgId, job.id).catch((cause: unknown) => {
      setMessage({ kind: 'error', text: cause instanceof Error ? cause.message : 'Could not load the applicants.' });
      return [];
    });
    setApplicants(list);
  }

  async function updateApplicant(appId: number, status: 'SHORTLISTED' | 'OFFERED' | 'REJECTED') {
    if (!orgId || !selectedJob) return;
    setBusy(true);
    try {
      await workforceApi.respondToJobApplication(orgId, selectedJob.id, appId, status);
      await viewApplicants(selectedJob);
    } catch (cause) {
      setMessage({ kind: 'error', text: cause instanceof Error ? cause.message : 'Could not update the application.' });
    } finally {
      setBusy(false);
    }
  }

  const appliedJobIds = new Set(myApps.map((a) => a.jobId));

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

  const tabs: UnderlineTabItem<JobTab>[] = [
    { id: 'board', label: 'Community Board', badge: jobs.length },
    { id: 'myapps', label: 'My Applications', badge: myApps.length },
    ...(orgId ? [{ id: 'manage' as const, label: 'Manage Listings', badge: orgJobs.length }] : []),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mana Community Job Board"
        description="Discover full-time, part-time, gig, and internship openings across Mana businesses and manage hiring pipelines."
        actions={
          <div className="flex flex-wrap gap-2.5">
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => void (async () => {
                setBusy(true);
                try {
                  const res = await automationApi.triggerWorkflow<object, { summary: string }>(
                    'jobs-posting-review',
                    { activeJobs: jobs.length, orgId },
                  );
                  setAiInsight(res.status === 'success' ? res.data.summary : 'The AI hiring review is not available right now, so nothing was checked.');
                } finally { setBusy(false); }
              })()}
            >
              AI Hiring Insights
            </Button>
            {orgId && isManager ? (
              <Button leftIcon={<PlusIcon size={16} />} onClick={() => setPostOpen(true)}>Post Job</Button>
            ) : null}
          </div>
        }
      />

      {aiInsight ? <NotificationBanner variant="info" onDismiss={() => setAiInsight('')}>{aiInsight}</NotificationBanner> : null}
      {message ? <NotificationBanner variant={message.kind} onDismiss={() => setMessage(null)}>{message.text}</NotificationBanner> : null}
      {loading ? null : <LoadProblemsBanner problems={problems} onRetry={() => void refresh()} />}

      <UnderlineTabs ariaLabel="Job board sections" tabs={tabs} value={tab} onChange={setTab} />

      {tab === 'board' ? (
        <div className="space-y-4">
          <form
            className="flex max-w-md gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void refresh();
            }}
          >
            <div className="relative flex-1">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)]">
                <SearchIcon size={15} />
              </span>
              <Input
                id="job-search"
                aria-label="Search jobs"
                placeholder="Search by job title…"
                className="pl-9"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <Button type="submit" variant="outline" disabled={loading}>Search</Button>
          </form>

          <DataTable
            loading={loading}
            rows={jobs}
            getRowId={(r) => r.id}
            emptyState="No active job openings match your search."
            columns={[
              { key: 'title', header: 'Role', cell: (r) => <span className="font-medium text-[var(--foreground)]">{r.title}</span> },
              { key: 'employmentType', header: 'Type' },
              { key: 'location', header: 'Location', cell: (r) => r.location ?? (r.isRemote ? 'Remote' : '—') },
              {
                key: 'salary',
                header: 'Salary Range',
                cell: (r) => <span className="font-mono-num text-xs">{r.salaryMin || r.salaryMax ? `₹${r.salaryMin ?? 0}–₹${r.salaryMax ?? 0}` : '—'}</span>,
              },
              {
                key: 'apply',
                header: 'Action',
                align: 'right',
                cell: (r) =>
                  appliedJobIds.has(r.id) ? (
                    <StatusBadge status="APPLIED" label="Applied" />
                  ) : (
                    <Button size="sm" onClick={() => setApplyTarget(r)}>Apply</Button>
                  ),
              },
            ]}
          />
        </div>
      ) : null}

      {tab === 'myapps' ? (
        <DataTable
          rows={myApps}
          getRowId={(r) => r.id}
          emptyState="No applications submitted yet."
          columns={[
            { key: 'jobTitle', header: 'Job', cell: (r) => <span className="font-medium">{r.jobTitle ?? `Job #${r.jobId}`}</span> },
            { key: 'status', header: 'Status', cell: (r) => <StatusBadge status={r.status} /> },
            { key: 'appliedAt', header: 'Applied Date', cell: (r) => <span className="font-mono-num text-xs text-[var(--muted-foreground)]">{new Date(r.appliedAt).toLocaleDateString()}</span> },
          ]}
        />
      ) : null}

      {tab === 'manage' ? (
        <DataTable
          rows={orgJobs}
          getRowId={(r) => r.id}
          emptyState="No job listings created for this organisation."
          columns={[
            { key: 'title', header: 'Listing', cell: (r) => <span className="font-medium">{r.title}</span> },
            { key: 'employmentType', header: 'Type' },
            { key: 'status', header: 'Status', cell: (r) => <StatusBadge status={r.status} /> },
            {
              key: 'actions',
              header: 'Actions',
              align: 'right',
              cell: (r) => (
                <div className="flex flex-wrap justify-end gap-2">
                  <Button size="sm" onClick={() => void viewApplicants(r)}>Pipeline</Button>
                  {isManager && r.status === 'ACTIVE' ? (
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => void runAction(() => workforceApi.pauseJobListing(orgId!, r.id))}>Pause</Button>
                  ) : null}
                  {isManager && r.status !== 'CLOSED' ? (
                    <Button size="sm" variant="outline" className="text-[var(--destructive)]" disabled={busy} onClick={() => void runAction(() => workforceApi.closeJobListing(orgId!, r.id))}>Close</Button>
                  ) : null}
                </div>
              ),
            },
          ]}
        />
      ) : null}

      <Modal open={Boolean(applyTarget)} onClose={() => setApplyTarget(null)} title={`Apply: ${applyTarget?.title ?? ''}`}>
        <form className="space-y-4" onSubmit={submitApply}>
          <FormField label="Cover Note (Optional)" htmlFor="job-cover-note">
            <Textarea id="job-cover-note" value={coverNote} onChange={(e) => setCoverNote(e.target.value)} placeholder="Share relevant experience…" />
          </FormField>
          <div className="flex justify-end gap-2 border-t border-[var(--border)] pt-3">
            <Button type="button" variant="outline" onClick={() => setApplyTarget(null)}>Cancel</Button>
            <Button type="submit" disabled={busy}>Submit Application</Button>
          </div>
        </form>
      </Modal>

      <Modal open={postOpen} onClose={() => setPostOpen(false)} title="Post Community Job">
        <form className="space-y-4" onSubmit={submitJob}>
          <FormField label="Job Title" htmlFor="new-job-title" required>
            <Input id="new-job-title" value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} required />
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Employment Type" htmlFor="new-job-type">
              <Select id="new-job-type" value={form.employmentType} onChange={(e) => setForm((p) => ({ ...p, employmentType: e.target.value }))}>
                <option value="FULL_TIME">Full Time</option>
                <option value="PART_TIME">Part Time</option>
                <option value="CONTRACT">Contract</option>
                <option value="GIG">Gig</option>
                <option value="INTERNSHIP">Internship</option>
              </Select>
            </FormField>
            <FormField label="Location" htmlFor="new-job-loc">
              <Input id="new-job-loc" value={form.location} onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))} />
            </FormField>
            <FormField label="Min Salary (₹)" htmlFor="new-job-min">
              <Input id="new-job-min" type="number" min="0" className="font-mono-num" value={form.salaryMin} onChange={(e) => setForm((p) => ({ ...p, salaryMin: e.target.value }))} />
            </FormField>
            <FormField label="Max Salary (₹)" htmlFor="new-job-max">
              <Input id="new-job-max" type="number" min="0" className="font-mono-num" value={form.salaryMax} onChange={(e) => setForm((p) => ({ ...p, salaryMax: e.target.value }))} />
            </FormField>
          </div>
          <FormField label="Required Skills" htmlFor="new-job-skills">
            <Input id="new-job-skills" value={form.requiredSkills} onChange={(e) => setForm((p) => ({ ...p, requiredSkills: e.target.value }))} />
          </FormField>
          <FormField label="Description" htmlFor="new-job-desc">
            <Textarea id="new-job-desc" value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} />
          </FormField>
          <div className="flex justify-end gap-2 border-t border-[var(--border)] pt-3">
            <Button type="button" variant="outline" onClick={() => setPostOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={busy}>Publish Job</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(selectedJob)} onClose={() => setSelectedJob(null)} title={`Applicant Pipeline — ${selectedJob?.title ?? ''}`} size="lg">
        <DataTable
          rows={applicants}
          getRowId={(r) => r.id}
          emptyState="No applicants yet."
          columns={[
            { key: 'manaUserId', header: 'Candidate', cell: (r) => <span className="font-mono-num">User #{r.manaUserId}</span> },
            { key: 'status', header: 'Stage', cell: (r) => <StatusBadge status={r.status} /> },
            {
              key: 'actions',
              header: 'Decision',
              align: 'right',
              cell: (r) =>
                isManager ? (
                  <div className="flex justify-end gap-1.5">
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => void updateApplicant(r.id, 'SHORTLISTED')}>Shortlist</Button>
                    <Button size="sm" disabled={busy} onClick={() => void updateApplicant(r.id, 'OFFERED')}>Offer</Button>
                    <Button size="sm" variant="outline" className="text-[var(--destructive)]" disabled={busy} onClick={() => void updateApplicant(r.id, 'REJECTED')}>Reject</Button>
                  </div>
                ) : '—',
            },
          ]}
        />
      </Modal>

      <NodControlPanel
        client={nodApi}
        appId={nodProfile.id}
        portalName={nodProfile.name}
        skillName={nodProfile.skill}
        defaultWorkflow={nodProfile.defaultWorkflows[0]}
        guardrails={nodProfile.guardrails}
      />
    </div>
  );
}
