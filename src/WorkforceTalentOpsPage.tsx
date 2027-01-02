import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DataTable,
  EmptyState,
  FormField,
  Input,
  NotificationBanner,
  PageHeader,
  Select,
  Spinner,
  StatCard,
  Textarea,
} from '@manacommunityapp/ui-kit';
import { api } from './lib/api';
import { findLoadProblems, NO_PROBLEMS, type LoadProblems } from './lib/loadProblems';
import { LoadProblemsBanner } from './lib/LoadProblemsBanner';
import { BoxIcon, BriefcaseIcon, DownloadIcon, SchoolIcon, SupportIcon } from './components/Icons';
import { StatusBadge } from './components/StatusBadge';
import { UnderlineTabs, type UnderlineTabItem } from './components/UnderlineTabs';

export type TalentOpsTab = 'assets' | 'helpdesk' | 'learning' | 'performance' | 'recruitment' | 'reports' | 'org-chart';

type AnyRec = Record<string, unknown>;

const TABS: readonly UnderlineTabItem<TalentOpsTab>[] = [
  { id: 'assets', label: 'Assets' },
  { id: 'helpdesk', label: 'Helpdesk & Notices' },
  { id: 'learning', label: 'Learning' },
  { id: 'performance', label: 'Performance' },
  { id: 'recruitment', label: 'Recruitment' },
  { id: 'reports', label: 'Reports' },
  { id: 'org-chart', label: 'Org Chart' },
];

function asList(value: unknown): AnyRec[] {
  if (Array.isArray(value)) return value as AnyRec[];
  if (value && typeof value === 'object') {
    const obj = value as { data?: unknown; content?: unknown };
    if (Array.isArray(obj.data)) return obj.data as AnyRec[];
    if (Array.isArray(obj.content)) return obj.content as AnyRec[];
  }
  return [];
}

function textOf(row: AnyRec, ...keys: string[]): string {
  for (const key of keys) {
    const v = row[key];
    if (v !== undefined && v !== null && String(v).trim() !== '') return String(v);
  }
  return '—';
}

function fullNameOf(emp: AnyRec): string {
  const combined = [emp.firstName, emp.lastName].filter((part) => typeof part === 'string' && part.trim()).join(' ');
  return combined || textOf(emp, 'fullName', 'name', 'employeeCode');
}

export default function WorkforceTalentOpsPage({
  orgId,
  isManager,
  isHr,
  initialTab = 'assets',
}: {
  orgId: number | null;
  isManager: boolean;
  isHr: boolean;
  initialTab?: TalentOpsTab;
}) {
  const [tab, setTab] = useState<TalentOpsTab>(initialTab);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ variant: 'success' | 'error'; text: string } | null>(null);
  const [problems, setProblems] = useState<LoadProblems>(NO_PROBLEMS);

  const [myEmployeeId, setMyEmployeeId] = useState<number | null>(null);
  const [assets, setAssets] = useState<AnyRec[]>([]);
  const [myAssets, setMyAssets] = useState<AnyRec[]>([]);
  const [myTickets, setMyTickets] = useState<AnyRec[]>([]);
  const [openTickets, setOpenTickets] = useState<AnyRec[]>([]);
  const [announcements, setAnnouncements] = useState<AnyRec[]>([]);
  const [programs, setPrograms] = useState<AnyRec[]>([]);
  const [enrollments, setEnrollments] = useState<AnyRec[]>([]);
  const [certifications, setCertifications] = useState<AnyRec[]>([]);
  const [cycles, setCycles] = useState<AnyRec[]>([]);
  const [goals, setGoals] = useState<AnyRec[]>([]);
  const [postings, setPostings] = useState<AnyRec[]>([]);
  const [selectedPostingId, setSelectedPostingId] = useState<number | null>(null);
  const [applicants, setApplicants] = useState<AnyRec[]>([]);
  const [reportConfigs, setReportConfigs] = useState<AnyRec[]>([]);
  const [departments, setDepartments] = useState<AnyRec[]>([]);
  const [branches, setBranches] = useState<AnyRec[]>([]);
  const [hierarchy, setHierarchy] = useState<AnyRec[]>([]);

  // Form states
  const [assetName, setAssetName] = useState('');
  const [assetType, setAssetType] = useState('LAPTOP');
  const [assetCode, setAssetCode] = useState('');

  const [ticketCategory, setTicketCategory] = useState('HR_POLICY');
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketDescription, setTicketDescription] = useState('');
  const [resolutionNotes, setResolutionNotes] = useState<Record<string, string>>({});
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeBody, setNoticeBody] = useState('');

  const [programTitle, setProgramTitle] = useState('');
  const [programType, setProgramType] = useState('INTERNAL');
  const [programHours, setProgramHours] = useState('2');

  const [cycleName, setCycleName] = useState('');
  const [cycleStart, setCycleStart] = useState('');
  const [cycleEnd, setCycleEnd] = useState('');
  const [goalTitle, setGoalTitle] = useState('');

  const [postingTitle, setPostingTitle] = useState('');
  const [postingLocation, setPostingLocation] = useState('');
  const [postingOpenings, setPostingOpenings] = useState('1');
  const [applicantName, setApplicantName] = useState('');
  const [applicantEmail, setApplicantEmail] = useState('');

  const [reportName, setReportName] = useState('');
  const [reportType, setReportType] = useState('HEADCOUNT');

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const loadAll = useCallback(async () => {
    if (!orgId) return;
    setLoading(true);
    try {
      let employeeId: number | null = null;
      try {
        const me = await api.get<AnyRec>(`/v1/hr/organizations/${orgId}/employees/me`);
        if (typeof me?.id === 'number') employeeId = me.id;
      } catch {
        employeeId = null;
      }
      setMyEmployeeId(employeeId);

      const core = await Promise.allSettled([
        api.get<unknown>(`/v1/hr/operations/organizations/${orgId}/assets?size=50`),
        api.get<unknown>(`/v1/hr/operations/my-tickets?orgId=${orgId}&size=30`),
        isManager ? api.get<unknown>(`/v1/hr/operations/organizations/${orgId}/tickets/open?size=30`) : Promise.resolve([]),
        api.get<unknown>(`/v1/hr/operations/organizations/${orgId}/announcements`),
        api.get<unknown>(`/v1/hr/learning/organizations/${orgId}/programs?size=50`),
        api.get<unknown>(`/v1/hr/performance/organizations/${orgId}/cycles`),
        api.get<unknown>(`/v1/hr/recruitment/organizations/${orgId}/postings?size=50`),
        api.get<unknown>(`/v1/hr/reports/organizations/${orgId}/configs`),
        api.get<unknown>(`/v1/hr/organizations/${orgId}/departments`),
        api.get<unknown>(`/v1/hr/organizations/${orgId}/branches`),
        api.get<unknown>(`/v1/hr/organizations/${orgId}/employees/hierarchy`),
      ]);

      setProblems(
        findLoadProblems(
          ['assets', 'my tickets', ...(isManager ? ['open HR tickets'] : []), 'announcements', 'training programs', 'appraisal cycles', 'job postings', 'saved reports', 'departments', 'branches', 'org chart'],
          isManager ? core : [core[0], core[1], core[3], core[4], core[5], core[6], core[7], core[8], core[9], core[10]],
        ),
      );
      setAssets(core[0].status === 'fulfilled' ? asList(core[0].value) : []);
      setMyTickets(core[1].status === 'fulfilled' ? asList(core[1].value) : []);
      setOpenTickets(core[2].status === 'fulfilled' ? asList(core[2].value) : []);
      setAnnouncements(core[3].status === 'fulfilled' ? asList(core[3].value) : []);
      setPrograms(core[4].status === 'fulfilled' ? asList(core[4].value) : []);
      setCycles(core[5].status === 'fulfilled' ? asList(core[5].value) : []);
      const nextPostings = core[6].status === 'fulfilled' ? asList(core[6].value) : [];
      setPostings(nextPostings);
      setReportConfigs(core[7].status === 'fulfilled' ? asList(core[7].value) : []);
      setDepartments(core[8].status === 'fulfilled' ? asList(core[8].value) : []);
      setBranches(core[9].status === 'fulfilled' ? asList(core[9].value) : []);
      setHierarchy(core[10].status === 'fulfilled' ? asList(core[10].value) : []);

      if (employeeId) {
        const selfRes = await Promise.allSettled([
          api.get<unknown>(`/v1/hr/operations/employees/${employeeId}/assets?orgId=${orgId}`),
          api.get<unknown>(`/v1/hr/learning/employees/${employeeId}/enrollments?orgId=${orgId}`),
          api.get<unknown>(`/v1/hr/learning/employees/${employeeId}/certifications?orgId=${orgId}`),
          api.get<unknown>(`/v1/hr/performance/employees/${employeeId}/goals?orgId=${orgId}`),
        ]);
        setMyAssets(selfRes[0].status === 'fulfilled' ? asList(selfRes[0].value) : []);
        setEnrollments(selfRes[1].status === 'fulfilled' ? asList(selfRes[1].value) : []);
        setCertifications(selfRes[2].status === 'fulfilled' ? asList(selfRes[2].value) : []);
        setGoals(selfRes[3].status === 'fulfilled' ? asList(selfRes[3].value) : []);
      } else {
        setMyAssets([]);
        setEnrollments([]);
        setCertifications([]);
        setGoals([]);
      }

      if (isManager && nextPostings.length > 0) {
        const firstId = typeof nextPostings[0].id === 'number' ? nextPostings[0].id : null;
        setSelectedPostingId((prev) => (prev && nextPostings.some((p) => p.id === prev) ? prev : firstId));
      } else {
        setSelectedPostingId(null);
        setApplicants([]);
      }
    } finally {
      setLoading(false);
    }
  }, [orgId, isManager]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!orgId || !isManager || !selectedPostingId) {
      setApplicants([]);
      return;
    }
    let active = true;
    api
      .get<unknown>(`/v1/hr/recruitment/organizations/${orgId}/postings/${selectedPostingId}/applicants?size=50`)
      .then((res) => { if (active) setApplicants(asList(res)); })
      .catch(() => { if (active) setApplicants([]); });
    return () => { active = false; };
  }, [orgId, isManager, selectedPostingId]);

  async function runAction(successText: string, fn: () => Promise<unknown>) {
    setBusy(true);
    setNotice(null);
    try {
      await fn();
      setNotice({ variant: 'success', text: successText });
      await loadAll();
    } catch (err) {
      setNotice({ variant: 'error', text: err instanceof Error ? err.message : 'Request failed.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleExportCsv(type: string) {
    if (!orgId) return;
    setBusy(true);
    setNotice(null);
    try {
      const csv = await api.get<string>(`/v1/hr/reports/organizations/${orgId}/export`, { params: { reportType: type }, raw: true, timeoutMs: 60_000 });
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${type.toLowerCase()}_report.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setNotice({ variant: 'success', text: `${type} CSV exported.` });
    } catch (err) {
      setNotice({ variant: 'error', text: err instanceof Error ? err.message : 'Export failed.' });
    } finally {
      setBusy(false);
    }
  }

  if (!orgId) {
    return (
      <EmptyState
        title="No active HRM organisation"
        description="Select an organisation from the header to access assets, helpdesk, learning, performance, recruitment, reports, and org structure."
      />
    );
  }

  const createAsset = (e: FormEvent) => {
    e.preventDefault();
    if (!assetName.trim()) return;
    void runAction('Asset added.', async () => {
      await api.post(`/v1/hr/operations/organizations/${orgId}/assets`, {
        assetName: assetName.trim(),
        assetType,
        assetCode: assetCode.trim() || undefined,
      });
      setAssetName('');
      setAssetCode('');
    });
  };

  const createTicket = (e: FormEvent) => {
    e.preventDefault();
    if (!ticketSubject.trim() || !ticketDescription.trim()) return;
    void runAction('Helpdesk ticket submitted.', async () => {
      await api.post(`/v1/hr/operations/organizations/${orgId}/tickets`, {
        category: ticketCategory,
        subject: ticketSubject.trim(),
        description: ticketDescription.trim(),
        priority: 'MEDIUM',
      });
      setTicketSubject('');
      setTicketDescription('');
    });
  };

  const createAnnouncement = (e: FormEvent) => {
    e.preventDefault();
    if (!noticeTitle.trim() || !noticeBody.trim()) return;
    void runAction('Announcement published.', async () => {
      await api.post(`/v1/hr/operations/organizations/${orgId}/announcements`, {
        title: noticeTitle.trim(),
        body: noticeBody.trim(),
        targetType: 'ALL',
      });
      setNoticeTitle('');
      setNoticeBody('');
    });
  };

  const createProgram = (e: FormEvent) => {
    e.preventDefault();
    if (!programTitle.trim()) return;
    void runAction('Training program created.', async () => {
      await api.post(`/v1/hr/learning/organizations/${orgId}/programs`, {
        title: programTitle.trim(),
        trainingType: programType,
        durationHours: Number(programHours) || 1,
        status: 'ACTIVE',
      });
      setProgramTitle('');
    });
  };

  const createCycle = (e: FormEvent) => {
    e.preventDefault();
    if (!cycleName.trim() || !cycleStart || !cycleEnd) return;
    void runAction('Appraisal cycle created.', async () => {
      await api.post(`/v1/hr/performance/organizations/${orgId}/cycles`, {
        name: cycleName.trim(),
        periodStart: cycleStart,
        periodEnd: cycleEnd,
      });
      setCycleName('');
    });
  };

  const createGoal = (e: FormEvent) => {
    e.preventDefault();
    if (!goalTitle.trim() || !myEmployeeId) return;
    void runAction('Goal added.', async () => {
      await api.post(`/v1/hr/performance/organizations/${orgId}/employees/${myEmployeeId}/goals`, {
        title: goalTitle.trim(),
      });
      setGoalTitle('');
    });
  };

  const createPosting = (e: FormEvent) => {
    e.preventDefault();
    if (!postingTitle.trim()) return;
    void runAction('Job posting created.', async () => {
      await api.post(`/v1/hr/recruitment/organizations/${orgId}/postings`, {
        title: postingTitle.trim(),
        location: postingLocation.trim() || undefined,
        openings: Number(postingOpenings) || 1,
        status: 'OPEN',
      });
      setPostingTitle('');
      setPostingLocation('');
    });
  };

  const addApplicant = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedPostingId || !applicantName.trim() || !applicantEmail.trim()) return;
    void runAction('Applicant added.', async () => {
      const [firstName, ...rest] = applicantName.trim().split(/\s+/);
      await api.post(`/v1/hr/recruitment/organizations/${orgId}/postings/${selectedPostingId}/applicants`, {
        firstName,
        lastName: rest.join(' ') || undefined,
        email: applicantEmail.trim(),
      });
      setApplicantName('');
      setApplicantEmail('');
    });
  };

  const saveReportConfig = (e: FormEvent) => {
    e.preventDefault();
    if (!reportName.trim()) return;
    void runAction('Report configuration saved.', async () => {
      await api.post(`/v1/hr/reports/organizations/${orgId}/configs`, {
        name: reportName.trim(),
        reportType,
      });
      setReportName('');
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Talent, Workplace & Reports"
        description="Manage company assets, HR helpdesk & notices, training programs, appraisals, recruitment pipeline, CSV reports, and org chart."
      />

      {notice && (
        <NotificationBanner variant={notice.variant} onDismiss={() => setNotice(null)}>
          {notice.text}
        </NotificationBanner>
      )}
      <LoadProblemsBanner problems={problems} onRetry={() => void loadAll()} />

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Assets"
          value={<span className="font-mono-num">{assets.length}</span>}
          helper={`Assigned to me: ${myAssets.length}`}
          icon={<BoxIcon size={18} />}
        />
        <StatCard
          label="Helpdesk & Notices"
          value={<span className="font-mono-num">{myTickets.length + announcements.length}</span>}
          helper={isManager ? `Open queue: ${openTickets.length}` : 'My tickets & notices'}
          icon={<SupportIcon size={18} />}
        />
        <StatCard
          label="Training Programs"
          value={<span className="font-mono-num">{programs.length}</span>}
          helper={`My enrollments: ${enrollments.length}`}
          icon={<SchoolIcon size={18} />}
        />
        <StatCard
          label="Job Postings & Reports"
          value={<span className="font-mono-num">{postings.length}</span>}
          helper={`Saved reports: ${reportConfigs.length}`}
          icon={<BriefcaseIcon size={18} />}
        />
      </section>

      <UnderlineTabs ariaLabel="Talent and workplace modules" tabs={TABS} value={tab} onChange={setTab} />

      {loading ? (
        <div className="grid min-h-40 place-items-center">
          <Spinner label="Loading workplace modules" />
        </div>
      ) : null}

      {!loading && tab === 'assets' && (
        <div className="grid gap-6 lg:grid-cols-3">
          {isManager ? (
            <Card className="h-fit">
              <CardHeader><CardTitle>Add Organisation Asset</CardTitle></CardHeader>
              <CardContent>
                <form onSubmit={createAsset} className="space-y-3">
                  <FormField label="Asset Name" htmlFor="asset-name" required>
                    <Input id="asset-name" placeholder="MacBook Pro 14" value={assetName} onChange={(e) => setAssetName(e.target.value)} required />
                  </FormField>
                  <FormField label="Type" htmlFor="asset-type">
                    <Select id="asset-type" value={assetType} onChange={(e) => setAssetType(e.target.value)}>
                      <option value="LAPTOP">Laptop</option>
                      <option value="MOBILE">Mobile</option>
                      <option value="ACCESS_CARD">Access Card</option>
                      <option value="UNIFORM">Uniform</option>
                      <option value="EQUIPMENT">Equipment</option>
                    </Select>
                  </FormField>
                  <FormField label="Asset Code" htmlFor="asset-code">
                    <Input id="asset-code" className="font-mono-num" placeholder="AST-409 (optional)" value={assetCode} onChange={(e) => setAssetCode(e.target.value)} />
                  </FormField>
                  <Button type="submit" className="w-full" disabled={busy}>Add Asset</Button>
                </form>
              </CardContent>
            </Card>
          ) : null}

          <div className={isManager ? 'space-y-4 lg:col-span-2' : 'space-y-4 lg:col-span-3'}>
            <DataTable
              rows={assets}
              getRowId={(r, i) => String(r.id ?? i)}
              emptyState="No assets registered yet. IT devices, keys, and equipment appear here."
              columns={[
                { key: 'code', header: 'Code', cell: (a) => <span className="font-mono-num text-xs text-[var(--muted-foreground)]">{textOf(a, 'assetCode', 'serialNumber')}</span> },
                { key: 'name', header: 'Asset', cell: (a) => <span className="font-medium">{textOf(a, 'assetName', 'name')}</span> },
                { key: 'type', header: 'Type', cell: (a) => textOf(a, 'assetType') },
                { key: 'status', header: 'Status', cell: (a) => <StatusBadge status={textOf(a, 'status')} /> },
              ]}
            />

            <Card>
              <CardHeader><CardTitle>My Assigned Assets</CardTitle></CardHeader>
              <CardContent className="divide-y divide-[var(--border)]">
                {myAssets.length === 0 ? (
                  <p className="py-2 text-sm text-[var(--muted-foreground)]">Equipment assigned to your employee profile appears here.</p>
                ) : (
                  myAssets.map((item, idx) => {
                    const asset = (item.asset && typeof item.asset === 'object' ? item.asset : item) as AnyRec;
                    return (
                      <div key={String(item.id ?? idx)} className="flex items-center justify-between py-2.5 text-sm first:pt-0 last:pb-0">
                        <div>
                          <p className="font-medium text-[var(--foreground)]">{textOf(asset, 'assetName', 'name')}</p>
                          <p className="font-mono-num text-xs text-[var(--muted-foreground)]">{textOf(item, 'assignedDate', 'conditionOnAssign')}</p>
                        </div>
                        <StatusBadge status={textOf(item, 'status')} />
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {!loading && tab === 'helpdesk' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Submit Support Ticket</CardTitle></CardHeader>
            <CardContent className="space-y-5">
              <form onSubmit={createTicket} className="space-y-3">
                <FormField label="Category" htmlFor="ticket-cat">
                  <Select id="ticket-cat" value={ticketCategory} onChange={(e) => setTicketCategory(e.target.value)}>
                    <option value="HR_POLICY">HR Policy</option>
                    <option value="PAYROLL">Payroll</option>
                    <option value="IT_SUPPORT">IT Support</option>
                    <option value="FACILITIES">Facilities</option>
                  </Select>
                </FormField>
                <FormField label="Subject" htmlFor="ticket-subj" required>
                  <Input id="ticket-subj" placeholder="Brief summary" value={ticketSubject} onChange={(e) => setTicketSubject(e.target.value)} required />
                </FormField>
                <FormField label="Description" htmlFor="ticket-desc" required>
                  <Textarea id="ticket-desc" rows={3} placeholder="Describe your request" value={ticketDescription} onChange={(e) => setTicketDescription(e.target.value)} required />
                </FormField>
                <Button type="submit" disabled={busy}>Submit Ticket</Button>
              </form>

              <div className="space-y-2 border-t border-[var(--border)] pt-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">My Tickets</p>
                {myTickets.length === 0 ? (
                  <p className="text-sm text-[var(--muted-foreground)]">No tickets raised yet.</p>
                ) : (
                  <div className="divide-y divide-[var(--border)]">
                    {myTickets.map((t, idx) => (
                      <div key={String(t.id ?? idx)} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                        <div>
                          <p className="font-medium text-[var(--foreground)]">{textOf(t, 'subject')}</p>
                          <p className="font-mono-num text-xs text-[var(--muted-foreground)]">{textOf(t, 'ticketNumber')} · {textOf(t, 'category')}</p>
                        </div>
                        <StatusBadge status={textOf(t, 'status')} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Workplace Announcements</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              {isManager ? (
                <form onSubmit={createAnnouncement} className="space-y-3 border-b border-[var(--border)] pb-4">
                  <FormField label="Announcement Title" htmlFor="notice-title" required>
                    <Input id="notice-title" placeholder="Holiday Payroll Cutoff" value={noticeTitle} onChange={(e) => setNoticeTitle(e.target.value)} required />
                  </FormField>
                  <FormField label="Message to Staff" htmlFor="notice-body" required>
                    <Textarea id="notice-body" rows={2} placeholder="Share update across the organisation…" value={noticeBody} onChange={(e) => setNoticeBody(e.target.value)} required />
                  </FormField>
                  <Button type="submit" disabled={busy}>Publish Announcement</Button>
                </form>
              ) : null}

              {announcements.length === 0 ? (
                <p className="text-sm text-[var(--muted-foreground)]">No active announcements right now.</p>
              ) : (
                <div className="space-y-2.5">
                  {announcements.map((a, idx) => (
                    <div key={String(a.id ?? idx)} className="rounded-lg border border-[var(--border)] bg-[var(--muted)] p-3.5 text-sm">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-semibold text-[var(--foreground)]">{textOf(a, 'title')}</p>
                        <Badge variant="primary">{textOf(a, 'targetType')}</Badge>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[var(--muted-foreground)]">{textOf(a, 'body')}</p>
                    </div>
                  ))}
                </div>
              )}

              {isManager && (
                <div className="space-y-2 border-t border-[var(--border)] pt-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">Open HR Queue ({openTickets.length})</p>
                  {openTickets.length === 0 ? (
                    <p className="text-sm text-[var(--muted-foreground)]">All team tickets resolved.</p>
                  ) : (
                    <div className="divide-y divide-[var(--border)]">
                      {openTickets.map((t, idx) => {
                        const tid = t.id == null ? null : String(t.id);
                        return (
                          <div key={tid ?? `t-${idx}`} className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm">
                            <div className="min-w-0 flex-1">
                              <p className="font-medium text-[var(--foreground)]">{textOf(t, 'subject')}</p>
                              <p className="font-mono-num text-xs text-[var(--muted-foreground)]">{textOf(t, 'ticketNumber')} · {textOf(t, 'priority')}</p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <Input
                                aria-label={`Resolution note for ${textOf(t, 'subject')}`}
                                className="h-8 w-48 text-xs"
                                placeholder="Resolution summary"
                                value={tid ? (resolutionNotes[tid] ?? '') : ''}
                                onChange={(e) => tid && setResolutionNotes((prev) => ({ ...prev, [tid]: e.target.value }))}
                              />
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={busy || !tid}
                                onClick={() =>
                                  tid &&
                                  void runAction('Ticket resolved.', () =>
                                    api.post(`/v1/hr/operations/organizations/${orgId}/tickets/${tid}/resolve`, {
                                      resolution: resolutionNotes[tid]?.trim() || 'Resolved via Workforce Portal',
                                    }),
                                  )
                                }
                              >
                                Resolve
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {!loading && tab === 'learning' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Training Programs &amp; Certifications</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              {isManager ? (
                <form onSubmit={createProgram} className="grid gap-2 sm:grid-cols-4 border-b border-[var(--border)] pb-4">
                  <Input className="sm:col-span-2" aria-label="Program title" placeholder="Program title" value={programTitle} onChange={(e) => setProgramTitle(e.target.value)} required />
                  <Select aria-label="Training type" value={programType} onChange={(e) => setProgramType(e.target.value)}>
                    <option value="INTERNAL">Internal</option>
                    <option value="EXTERNAL">External</option>
                    <option value="COMPLIANCE">Compliance</option>
                    <option value="SAFETY">Safety</option>
                  </Select>
                  <div className="flex gap-2">
                    <Input aria-label="Duration hours" type="number" min="1" placeholder="Hrs" value={programHours} onChange={(e) => setProgramHours(e.target.value)} />
                    <Button type="submit" disabled={busy}>Create</Button>
                  </div>
                </form>
              ) : null}
              {programs.length === 0 ? (
                <EmptyState title="No training programs yet" description="Mandatory and elective courses appear here." />
              ) : (
                <div className="grid gap-3">
                  {programs.map((p, idx) => (
                    <div key={String(p.id ?? idx)} className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border)] p-3.5 text-sm">
                      <div>
                        <p className="font-semibold text-[var(--foreground)]">{textOf(p, 'title')}</p>
                        <p className="text-xs text-[var(--muted-foreground)]">{textOf(p, 'trainingType')} · <span className="font-mono-num">{textOf(p, 'durationHours')}h</span></p>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy || !myEmployeeId || !p.id}
                        onClick={() => void runAction('Enrolled in training program.', () => api.post(`/v1/hr/learning/organizations/${orgId}/programs/${String(p.id)}/enroll?employeeId=${myEmployeeId}`))}
                      >
                        Enroll
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>My Enrollments &amp; Certifications</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {enrollments.length === 0 && certifications.length === 0 ? (
                <EmptyState title="No enrollments or certificates" description="Enroll in a program to start tracking completion." />
              ) : (
                <div className="divide-y divide-[var(--border)]">
                  {enrollments.map((en, idx) => {
                    const prog = (en.program && typeof en.program === 'object' ? en.program : en) as AnyRec;
                    return (
                      <div key={String(en.id ?? idx)} className="flex items-center justify-between py-2.5 text-sm first:pt-0 last:pb-0">
                        <span className="font-medium text-[var(--foreground)]">{textOf(prog, 'title')}</span>
                        <StatusBadge status={textOf(en, 'status')} />
                      </div>
                    );
                  })}
                  {certifications.map((cert, idx) => (
                    <div key={`c-${String(cert.id ?? idx)}`} className="flex items-center justify-between py-2.5 text-sm first:pt-0 last:pb-0">
                      <span className="font-medium text-[var(--foreground)]">{textOf(cert, 'certificationName', 'name')}</span>
                      <StatusBadge status="CERTIFIED" label="Verified" />
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {!loading && tab === 'performance' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Appraisal Cycles</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              {isHr ? (
                <form onSubmit={createCycle} className="space-y-2 border-b border-[var(--border)] pb-4">
                  <Input aria-label="Cycle name" placeholder="Cycle name (e.g. FY26 Annual Review)" value={cycleName} onChange={(e) => setCycleName(e.target.value)} required />
                  <div className="grid gap-2 sm:grid-cols-3">
                    <Input aria-label="Period start" type="date" value={cycleStart} onChange={(e) => setCycleStart(e.target.value)} required />
                    <Input aria-label="Period end" type="date" value={cycleEnd} onChange={(e) => setCycleEnd(e.target.value)} required />
                    <Button type="submit" disabled={busy}>Create Cycle</Button>
                  </div>
                </form>
              ) : null}
              {cycles.length === 0 ? (
                <EmptyState title="No appraisal cycles" description="Performance review cycles will appear here." />
              ) : (
                <div className="space-y-2.5">
                  {cycles.map((c, idx) => (
                    <div key={String(c.id ?? idx)} className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border)] p-3.5 text-sm">
                      <div>
                        <p className="font-semibold text-[var(--foreground)]">{textOf(c, 'name')}</p>
                        <p className="font-mono-num text-xs text-[var(--muted-foreground)]">{textOf(c, 'periodStart')} → {textOf(c, 'periodEnd')}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={textOf(c, 'status')} />
                        {isHr && c.status === 'DRAFT' && c.id ? (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() => void runAction('Appraisal cycle activated.', () => api.patch(`/v1/hr/performance/organizations/${orgId}/cycles/${String(c.id)}/activate`))}
                          >
                            Activate
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>My Goals</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              {myEmployeeId ? (
                <form onSubmit={createGoal} className="flex gap-2">
                  <Input aria-label="New goal title" placeholder="New goal title" value={goalTitle} onChange={(e) => setGoalTitle(e.target.value)} required />
                  <Button type="submit" disabled={busy}>Add Goal</Button>
                </form>
              ) : null}
              {goals.length === 0 ? (
                <EmptyState title="No goals yet" description="Add quarterly objectives to track progress." />
              ) : (
                <div className="divide-y divide-[var(--border)]">
                  {goals.map((g, idx) => (
                    <div key={String(g.id ?? idx)} className="flex items-center justify-between py-2.5 text-sm first:pt-0 last:pb-0">
                      <span className="font-medium text-[var(--foreground)]">{textOf(g, 'title', 'name')}</span>
                      <Badge variant="primary" className="font-mono-num">{textOf(g, 'achievementPercent', 'progress')}%</Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {!loading && tab === 'recruitment' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Active Job Postings</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              {isManager ? (
                <form onSubmit={createPosting} className="grid gap-2 sm:grid-cols-3 border-b border-[var(--border)] pb-4">
                  <Input aria-label="Role title" placeholder="Role title" value={postingTitle} onChange={(e) => setPostingTitle(e.target.value)} required />
                  <Input aria-label="Location" placeholder="Location" value={postingLocation} onChange={(e) => setPostingLocation(e.target.value)} />
                  <div className="flex gap-2">
                    <Input aria-label="Openings" type="number" min="1" value={postingOpenings} onChange={(e) => setPostingOpenings(e.target.value)} />
                    <Button type="submit" disabled={busy}>Post</Button>
                  </div>
                </form>
              ) : null}
              {postings.length === 0 ? (
                <EmptyState title="No job postings" description="Open hiring requisitions appear here." />
              ) : (
                <div className="space-y-2.5">
                  {postings.map((p, idx) => {
                    const pid = typeof p.id === 'number' ? p.id : null;
                    const active = pid !== null && pid === selectedPostingId;
                    return (
                      <button
                        key={String(p.id ?? idx)}
                        type="button"
                        onClick={() => { if (isManager && pid) setSelectedPostingId(pid); }}
                        className={
                          active
                            ? 'flex w-full items-center justify-between rounded-lg border border-[var(--primary)] bg-[var(--mana-accent-soft)] p-3.5 text-left text-sm transition-colors'
                            : 'flex w-full items-center justify-between rounded-lg border border-[var(--border)] p-3.5 text-left text-sm transition-colors hover:bg-[var(--muted)]'
                        }
                      >
                        <div>
                          <p className="font-semibold text-[var(--foreground)]">{textOf(p, 'title')}</p>
                          <p className="text-xs text-[var(--muted-foreground)]">{textOf(p, 'location')} · Openings: <span className="font-mono-num">{textOf(p, 'openings')}</span></p>
                        </div>
                        <StatusBadge status={textOf(p, 'status')} />
                      </button>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Applicant Pipeline</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              {!isManager ? (
                <EmptyState title="Manager access required" description="Applicant screening is visible to HR and hiring managers." />
              ) : !selectedPostingId ? (
                <EmptyState title="Select a job posting" description="Click any posting on the left to inspect or add applicants." />
              ) : (
                <>
                  <form onSubmit={addApplicant} className="grid gap-2 sm:grid-cols-3 border-b border-[var(--border)] pb-4">
                    <Input aria-label="Candidate name" placeholder="Candidate name" value={applicantName} onChange={(e) => setApplicantName(e.target.value)} required />
                    <Input aria-label="Candidate email" type="email" placeholder="Email" value={applicantEmail} onChange={(e) => setApplicantEmail(e.target.value)} required />
                    <Button type="submit" disabled={busy}>Add Applicant</Button>
                  </form>
                  {applicants.length === 0 ? (
                    <p className="text-sm text-[var(--muted-foreground)]">No applicants for this posting yet.</p>
                  ) : (
                    <div className="divide-y divide-[var(--border)]">
                      {applicants.map((ap, idx) => (
                        <div key={String(ap.id ?? idx)} className="flex items-center justify-between py-2.5 text-sm first:pt-0 last:pb-0">
                          <div>
                            <p className="font-medium text-[var(--foreground)]">{[ap.firstName, ap.lastName].filter(Boolean).join(' ') || '-'}</p>
                            <p className="text-xs text-[var(--muted-foreground)]">{textOf(ap, 'email')}</p>
                          </div>
                          <StatusBadge status={textOf(ap, 'status')} />
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {!loading && tab === 'reports' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Saved Report Configurations</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              {isManager ? (
                <form onSubmit={saveReportConfig} className="flex flex-wrap gap-2">
                  <Input className="flex-1" aria-label="Report name" placeholder="Report name" value={reportName} onChange={(e) => setReportName(e.target.value)} required />
                  <Select aria-label="Report type" className="w-36" value={reportType} onChange={(e) => setReportType(e.target.value)}>
                    <option value="HEADCOUNT">Headcount</option>
                    <option value="ATTRITION">Attrition</option>
                    <option value="CUSTOM">Custom</option>
                  </Select>
                  <Button type="submit" disabled={busy}>Save</Button>
                </form>
              ) : null}
              {reportConfigs.length === 0 ? (
                <EmptyState title="No saved reports" description="Save recurring HR report definitions here." />
              ) : (
                <div className="divide-y divide-[var(--border)]">
                  {reportConfigs.map((cfg, idx) => (
                    <div key={String(cfg.id ?? idx)} className="flex items-center justify-between gap-2 py-2.5 text-sm first:pt-0 last:pb-0">
                      <div>
                        <p className="font-semibold text-[var(--foreground)]">{textOf(cfg, 'name')}</p>
                        <p className="text-xs text-[var(--muted-foreground)]">{textOf(cfg, 'reportType')}</p>
                      </div>
                      {isManager ? (
                        <div className="flex gap-2">
                          <Button size="sm" variant="outline" leftIcon={<DownloadIcon size={14} />} disabled={busy} onClick={() => void handleExportCsv(textOf(cfg, 'reportType'))}>
                            Export CSV
                          </Button>
                          {cfg.id ? (
                            <Button
                              size="sm"
                              variant="outline"
                              className="text-[var(--destructive)]"
                              disabled={busy}
                              onClick={() => void runAction('Report deleted.', () => api.delete(`/v1/hr/reports/organizations/${orgId}/configs/${String(cfg.id)}`))}
                            >
                              Delete
                            </Button>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Quick CSV Exports</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {!isManager ? (
                <EmptyState title="Manager access required" description="CSV report downloads require HR or manager access." />
              ) : (
                <div className="flex flex-wrap gap-2.5">
                  <Button leftIcon={<DownloadIcon size={15} />} disabled={busy} onClick={() => void handleExportCsv('HEADCOUNT')}>Download Headcount CSV</Button>
                  <Button variant="outline" leftIcon={<DownloadIcon size={15} />} disabled={busy} onClick={() => void handleExportCsv('ATTRITION')}>Download Attrition CSV</Button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {!loading && tab === 'org-chart' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card>
            <CardHeader><CardTitle>Departments ({departments.length})</CardTitle></CardHeader>
            <CardContent className="divide-y divide-[var(--border)]">
              {departments.length === 0 ? (
                <p className="py-2 text-sm text-[var(--muted-foreground)]">No departments configured.</p>
              ) : (
                departments.map((d, idx) => (
                  <div key={String(d.id ?? idx)} className="flex items-center justify-between py-2.5 text-sm first:pt-0 last:pb-0">
                    <span className="font-medium text-[var(--foreground)]">{textOf(d, 'departmentName', 'name')}</span>
                    <Badge className="font-mono-num">{textOf(d, 'departmentCode')}</Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Branches ({branches.length})</CardTitle></CardHeader>
            <CardContent className="divide-y divide-[var(--border)]">
              {branches.length === 0 ? (
                <p className="py-2 text-sm text-[var(--muted-foreground)]">No branches configured.</p>
              ) : (
                branches.map((b, idx) => (
                  <div key={String(b.id ?? idx)} className="py-2.5 text-sm first:pt-0 last:pb-0">
                    <p className="font-medium text-[var(--foreground)]">{textOf(b, 'branchName', 'name')}</p>
                    <p className="text-xs text-[var(--muted-foreground)]">{textOf(b, 'city')} · <span className="font-mono-num">{textOf(b, 'branchCode')}</span></p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Reporting Hierarchy ({hierarchy.length})</CardTitle></CardHeader>
            <CardContent className="divide-y divide-[var(--border)]">
              {hierarchy.length === 0 ? (
                <p className="py-2 text-sm text-[var(--muted-foreground)]">No reporting nodes returned.</p>
              ) : (
                hierarchy.slice(0, 30).map((node, idx) => (
                  <div key={String(node.id ?? idx)} className="flex items-center justify-between py-2.5 text-sm first:pt-0 last:pb-0">
                    <div>
                      <p className="font-medium text-[var(--foreground)]">{fullNameOf(node)}</p>
                      <p className="text-xs text-[var(--muted-foreground)]">{textOf(node, 'designation', 'designationName', 'role')}</p>
                    </div>
                    <StatusBadge status={textOf(node, 'employmentStatus', 'status')} />
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
