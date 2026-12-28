import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  NotificationBanner,
  PageHeader,
  Select,
  Spinner,
  StatCard,
} from '@manacommunityapp/ui-kit';
import { api } from './lib/api';

export type TalentOpsTab = 'assets' | 'helpdesk' | 'learning' | 'performance' | 'recruitment' | 'reports' | 'org-chart';

type AnyRec = Record<string, unknown>;

const TABS: Array<[TalentOpsTab, string]> = [
  ['assets', 'Assets'],
  ['helpdesk', 'Helpdesk & Notices'],
  ['learning', 'Learning'],
  ['performance', 'Performance'],
  ['recruitment', 'Recruitment'],
  ['reports', 'Reports'],
  ['org-chart', 'Org Chart'],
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

function resolveApiBase(): string {
  return (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');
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
      const response = await fetch(`${resolveApiBase()}/v1/hr/reports/organizations/${orgId}/export?reportType=${encodeURIComponent(type)}`, {
        credentials: 'include',
      });
      if (!response.ok) throw new Error(`Export failed (HTTP ${response.status}).`);
      const blob = await response.blob();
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
      await api.post(`/v1/hr/recruitment/organizations/${orgId}/postings/${selectedPostingId}/applicants`, {
        fullName: applicantName.trim(),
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
        title={`Talent, Workplace & Reports (Org #${orgId})`}
        description="Manage company assets, HR helpdesk & notices, training programs, appraisals, recruitment pipeline, CSV reports, and org chart."
      />

      {notice && (
        <NotificationBanner variant={notice.variant} onDismiss={() => setNotice(null)}>
          {notice.text}
        </NotificationBanner>
      )}

      <div className="grid gap-4 md:grid-cols-4">
        <StatCard label="Assets" value={assets.length} helper={`Assigned to me: ${myAssets.length}`} />
        <StatCard label="Helpdesk & Notices" value={myTickets.length + announcements.length} helper={isManager ? `Open queue: ${openTickets.length}` : undefined} />
        <StatCard label="Training Programs" value={programs.length} helper={`My enrollments: ${enrollments.length}`} />
        <StatCard label="Job Postings & Reports" value={postings.length} helper={`Saved reports: ${reportConfigs.length}`} />
      </div>

      <div className="flex flex-wrap gap-2">
        {TABS.map(([id, label]) => (
          <Button key={id} variant={tab === id ? 'primary' : 'outline'} size="sm" onClick={() => setTab(id)}>
            {label}
          </Button>
        ))}
      </div>

      {loading ? (
        <div className="grid min-h-40 place-items-center">
          <Spinner label="Loading workplace modules" />
        </div>
      ) : null}

      {!loading && tab === 'assets' && (
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Organisation Assets</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {isManager ? (
                <form onSubmit={createAsset} className="grid gap-2 sm:grid-cols-3">
                  <Input placeholder="Asset name" value={assetName} onChange={(e) => setAssetName(e.target.value)} required />
                  <Select value={assetType} onChange={(e) => setAssetType(e.target.value)}>
                    <option value="LAPTOP">Laptop</option>
                    <option value="MOBILE">Mobile</option>
                    <option value="ACCESS_CARD">Access Card</option>
                    <option value="UNIFORM">Uniform</option>
                    <option value="EQUIPMENT">Equipment</option>
                  </Select>
                  <div className="flex gap-2">
                    <Input placeholder="Code (optional)" value={assetCode} onChange={(e) => setAssetCode(e.target.value)} />
                    <Button type="submit" disabled={busy}>Add</Button>
                  </div>
                </form>
              ) : null}
              {assets.length === 0 ? (
                <EmptyState title="No assets registered" description="IT devices, keys, and equipment appear here." />
              ) : (
                assets.map((asset, idx) => (
                  <div key={String(asset.id ?? idx)} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                    <div>
                      <p className="font-semibold">{textOf(asset, 'assetName', 'name')}</p>
                      <p className="text-xs text-slate-500">{textOf(asset, 'assetType')} · {textOf(asset, 'assetCode', 'serialNumber')}</p>
                    </div>
                    <Badge variant={asset.status === 'AVAILABLE' ? 'success' : 'default'}>{textOf(asset, 'status')}</Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>My Assigned Assets</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {myAssets.length === 0 ? (
                <EmptyState title="No assets assigned" description="Equipment assigned to your employee profile appears here." />
              ) : (
                myAssets.map((item, idx) => {
                  const asset = (item.asset && typeof item.asset === 'object' ? item.asset : item) as AnyRec;
                  return (
                    <div key={String(item.id ?? idx)} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                      <div>
                        <p className="font-semibold">{textOf(asset, 'assetName', 'name')}</p>
                        <p className="text-xs text-slate-500">{textOf(item, 'assignedDate', 'conditionOnAssign')}</p>
                      </div>
                      <Badge>{textOf(item, 'status')}</Badge>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {!loading && tab === 'helpdesk' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>HR Helpdesk Tickets</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={createTicket} className="space-y-2">
                <div className="grid gap-2 sm:grid-cols-3">
                  <Select value={ticketCategory} onChange={(e) => setTicketCategory(e.target.value)}>
                    <option value="HR_POLICY">HR Policy</option>
                    <option value="PAYROLL">Payroll</option>
                    <option value="IT_SUPPORT">IT Support</option>
                    <option value="FACILITIES">Facilities</option>
                  </Select>
                  <Input className="sm:col-span-2" placeholder="Ticket subject" value={ticketSubject} onChange={(e) => setTicketSubject(e.target.value)} required />
                </div>
                <div className="flex gap-2">
                  <Input placeholder="Describe your request" value={ticketDescription} onChange={(e) => setTicketDescription(e.target.value)} required />
                  <Button type="submit" disabled={busy}>Submit</Button>
                </div>
              </form>

              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">My Tickets</p>
                {myTickets.length === 0 ? (
                  <p className="text-sm text-slate-500">No tickets raised yet.</p>
                ) : (
                  myTickets.map((t, idx) => (
                    <div key={String(t.id ?? idx)} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                      <div>
                        <p className="font-semibold">{textOf(t, 'subject')}</p>
                        <p className="text-xs text-slate-500">{textOf(t, 'ticketNumber')} · {textOf(t, 'category')}</p>
                      </div>
                      <Badge>{textOf(t, 'status')}</Badge>
                    </div>
                  ))
                )}
              </div>

              {isManager && (
                <div className="space-y-2 border-t pt-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Open Team Queue ({openTickets.length})</p>
                  {openTickets.map((t, idx) => (
                    <div key={String(t.id ?? idx)} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                      <div>
                        <p className="font-semibold">{textOf(t, 'subject')}</p>
                        <p className="text-xs text-slate-500">{textOf(t, 'ticketNumber')} · {textOf(t, 'priority')}</p>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy || !t.id}
                        onClick={() => void runAction('Ticket resolved.', () => api.post(`/v1/hr/operations/organizations/${orgId}/tickets/${String(t.id)}/resolve`, { resolution: 'Resolved via Workforce Portal' }))}
                      >
                        Resolve
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Workplace Announcements</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {isManager ? (
                <form onSubmit={createAnnouncement} className="space-y-2">
                  <Input placeholder="Announcement title" value={noticeTitle} onChange={(e) => setNoticeTitle(e.target.value)} required />
                  <div className="flex gap-2">
                    <Input placeholder="Message to staff" value={noticeBody} onChange={(e) => setNoticeBody(e.target.value)} required />
                    <Button type="submit" disabled={busy}>Publish</Button>
                  </div>
                </form>
              ) : null}
              {announcements.length === 0 ? (
                <EmptyState title="No active announcements" description="Company-wide notices and updates appear here." />
              ) : (
                announcements.map((a, idx) => (
                  <div key={String(a.id ?? idx)} className="rounded-lg border p-3 text-sm">
                    <div className="flex items-center justify-between">
                      <p className="font-semibold">{textOf(a, 'title')}</p>
                      <Badge>{textOf(a, 'targetType')}</Badge>
                    </div>
                    <p className="mt-1 text-slate-600">{textOf(a, 'body')}</p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {!loading && tab === 'learning' && (
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Training Programs</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {isManager ? (
                <form onSubmit={createProgram} className="grid gap-2 sm:grid-cols-3">
                  <Input placeholder="Program title" value={programTitle} onChange={(e) => setProgramTitle(e.target.value)} required />
                  <Select value={programType} onChange={(e) => setProgramType(e.target.value)}>
                    <option value="INTERNAL">Internal</option>
                    <option value="EXTERNAL">External</option>
                    <option value="COMPLIANCE">Compliance</option>
                    <option value="SAFETY">Safety</option>
                  </Select>
                  <div className="flex gap-2">
                    <Input type="number" min="1" placeholder="Hours" value={programHours} onChange={(e) => setProgramHours(e.target.value)} />
                    <Button type="submit" disabled={busy}>Create</Button>
                  </div>
                </form>
              ) : null}
              {programs.length === 0 ? (
                <EmptyState title="No training programs yet" description="Mandatory and elective courses appear here." />
              ) : (
                programs.map((p, idx) => (
                  <div key={String(p.id ?? idx)} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                    <div>
                      <p className="font-semibold">{textOf(p, 'title')}</p>
                      <p className="text-xs text-slate-500">{textOf(p, 'trainingType')} · {textOf(p, 'durationHours')}h</p>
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
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>My Enrollments & Certifications</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {enrollments.length === 0 && certifications.length === 0 ? (
                <EmptyState title="No enrollments or certificates" description="Enroll in a program to start tracking completion." />
              ) : (
                <>
                  {enrollments.map((en, idx) => {
                    const prog = (en.program && typeof en.program === 'object' ? en.program : en) as AnyRec;
                    return (
                      <div key={String(en.id ?? idx)} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                        <span>{textOf(prog, 'title')}</span>
                        <Badge>{textOf(en, 'status')}</Badge>
                      </div>
                    );
                  })}
                  {certifications.map((cert, idx) => (
                    <div key={`c-${String(cert.id ?? idx)}`} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                      <span>{textOf(cert, 'certificationName', 'name')}</span>
                      <Badge variant="success">Verified</Badge>
                    </div>
                  ))}
                </>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {!loading && tab === 'performance' && (
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Appraisal Cycles</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {isHr ? (
                <form onSubmit={createCycle} className="space-y-2">
                  <Input placeholder="Cycle name (e.g. FY26 Annual Review)" value={cycleName} onChange={(e) => setCycleName(e.target.value)} required />
                  <div className="grid gap-2 sm:grid-cols-3">
                    <Input type="date" value={cycleStart} onChange={(e) => setCycleStart(e.target.value)} required />
                    <Input type="date" value={cycleEnd} onChange={(e) => setCycleEnd(e.target.value)} required />
                    <Button type="submit" disabled={busy}>Create</Button>
                  </div>
                </form>
              ) : null}
              {cycles.length === 0 ? (
                <EmptyState title="No appraisal cycles" description="Performance review cycles will appear here." />
              ) : (
                cycles.map((c, idx) => (
                  <div key={String(c.id ?? idx)} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                    <div>
                      <p className="font-semibold">{textOf(c, 'name')}</p>
                      <p className="text-xs text-slate-500">{textOf(c, 'periodStart')} to {textOf(c, 'periodEnd')}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={c.status === 'ACTIVE' ? 'success' : 'default'}>{textOf(c, 'status')}</Badge>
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
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>My Goals</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {myEmployeeId ? (
                <form onSubmit={createGoal} className="flex gap-2">
                  <Input placeholder="New goal title" value={goalTitle} onChange={(e) => setGoalTitle(e.target.value)} required />
                  <Button type="submit" disabled={busy}>Add</Button>
                </form>
              ) : null}
              {goals.length === 0 ? (
                <EmptyState title="No goals yet" description="Add quarterly objectives to track progress." />
              ) : (
                goals.map((g, idx) => (
                  <div key={String(g.id ?? idx)} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                    <span>{textOf(g, 'title', 'name')}</span>
                    <Badge>{textOf(g, 'achievementPercent', 'progress')}%</Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {!loading && tab === 'recruitment' && (
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Job Postings</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {isManager ? (
                <form onSubmit={createPosting} className="grid gap-2 sm:grid-cols-3">
                  <Input placeholder="Role title" value={postingTitle} onChange={(e) => setPostingTitle(e.target.value)} required />
                  <Input placeholder="Location" value={postingLocation} onChange={(e) => setPostingLocation(e.target.value)} />
                  <div className="flex gap-2">
                    <Input type="number" min="1" value={postingOpenings} onChange={(e) => setPostingOpenings(e.target.value)} />
                    <Button type="submit" disabled={busy}>Post</Button>
                  </div>
                </form>
              ) : null}
              {postings.length === 0 ? (
                <EmptyState title="No job postings" description="Open hiring requisitions appear here." />
              ) : (
                postings.map((p, idx) => {
                  const pid = typeof p.id === 'number' ? p.id : null;
                  const active = pid !== null && pid === selectedPostingId;
                  return (
                    <div
                      key={String(p.id ?? idx)}
                      className={`flex cursor-pointer items-center justify-between rounded-lg border p-3 text-sm ${active ? 'border-slate-900 bg-slate-50' : ''}`}
                      onClick={() => { if (isManager && pid) setSelectedPostingId(pid); }}
                    >
                      <div>
                        <p className="font-semibold">{textOf(p, 'title')}</p>
                        <p className="text-xs text-slate-500">{textOf(p, 'location')} · Openings: {textOf(p, 'openings')}</p>
                      </div>
                      <Badge variant={p.status === 'OPEN' ? 'success' : 'default'}>{textOf(p, 'status')}</Badge>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Applicants Pipeline</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {!isManager ? (
                <EmptyState title="Manager access required" description="Applicant screening is visible to HR and hiring managers." />
              ) : !selectedPostingId ? (
                <EmptyState title="Select a job posting" description="Click any posting on the left to inspect or add applicants." />
              ) : (
                <>
                  <form onSubmit={addApplicant} className="grid gap-2 sm:grid-cols-3">
                    <Input placeholder="Candidate name" value={applicantName} onChange={(e) => setApplicantName(e.target.value)} required />
                    <Input type="email" placeholder="Email" value={applicantEmail} onChange={(e) => setApplicantEmail(e.target.value)} required />
                    <Button type="submit" disabled={busy}>Add Applicant</Button>
                  </form>
                  {applicants.length === 0 ? (
                    <p className="text-sm text-slate-500">No applicants for this posting yet.</p>
                  ) : (
                    applicants.map((ap, idx) => (
                      <div key={String(ap.id ?? idx)} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                        <div>
                          <p className="font-semibold">{textOf(ap, 'fullName', 'name')}</p>
                          <p className="text-xs text-slate-500">{textOf(ap, 'email')}</p>
                        </div>
                        <Badge>{textOf(ap, 'status')}</Badge>
                      </div>
                    ))
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {!loading && tab === 'reports' && (
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Saved Report Configurations</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {isManager ? (
                <form onSubmit={saveReportConfig} className="flex flex-wrap gap-2">
                  <Input className="flex-1" placeholder="Report name" value={reportName} onChange={(e) => setReportName(e.target.value)} required />
                  <Select value={reportType} onChange={(e) => setReportType(e.target.value)}>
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
                reportConfigs.map((cfg, idx) => (
                  <div key={String(cfg.id ?? idx)} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                    <div>
                      <p className="font-semibold">{textOf(cfg, 'name')}</p>
                      <p className="text-xs text-slate-500">{textOf(cfg, 'reportType')}</p>
                    </div>
                    {isManager ? (
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" disabled={busy} onClick={() => void handleExportCsv(textOf(cfg, 'reportType'))}>
                          Export CSV
                        </Button>
                        {cfg.id ? (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() => void runAction('Report deleted.', () => api.delete(`/v1/hr/reports/organizations/${orgId}/configs/${String(cfg.id)}`))}
                          >
                            Delete
                          </Button>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Quick CSV Exports</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {!isManager ? (
                <EmptyState title="Manager access required" description="CSV report downloads require HR or manager access." />
              ) : (
                <div className="flex flex-wrap gap-2">
                  <Button disabled={busy} onClick={() => void handleExportCsv('HEADCOUNT')}>Download Headcount CSV</Button>
                  <Button variant="outline" disabled={busy} onClick={() => void handleExportCsv('ATTRITION')}>Download Attrition CSV</Button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {!loading && tab === 'org-chart' && (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card>
            <CardHeader><CardTitle>Departments ({departments.length})</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {departments.length === 0 ? (
                <p className="text-sm text-slate-500">No departments configured.</p>
              ) : (
                departments.map((d, idx) => (
                  <div key={String(d.id ?? idx)} className="flex items-center justify-between rounded-lg border p-2.5 text-sm">
                    <span className="font-medium">{textOf(d, 'departmentName', 'name')}</span>
                    <Badge>{textOf(d, 'departmentCode')}</Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Branches ({branches.length})</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {branches.length === 0 ? (
                <p className="text-sm text-slate-500">No branches configured.</p>
              ) : (
                branches.map((b, idx) => (
                  <div key={String(b.id ?? idx)} className="rounded-lg border p-2.5 text-sm">
                    <p className="font-medium">{textOf(b, 'branchName', 'name')}</p>
                    <p className="text-xs text-slate-500">{textOf(b, 'city')} · {textOf(b, 'branchCode')}</p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Reporting Hierarchy ({hierarchy.length})</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {hierarchy.length === 0 ? (
                <p className="text-sm text-slate-500">No reporting nodes returned.</p>
              ) : (
                hierarchy.slice(0, 30).map((node, idx) => (
                  <div key={String(node.id ?? idx)} className="flex items-center justify-between rounded-lg border p-2.5 text-sm">
                    <div>
                      <p className="font-medium">{fullNameOf(node)}</p>
                      <p className="text-xs text-slate-500">{textOf(node, 'designation', 'designationName', 'role')}</p>
                    </div>
                    <Badge>{textOf(node, 'employmentStatus', 'status')}</Badge>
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
