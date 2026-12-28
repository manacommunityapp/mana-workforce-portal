import { useEffect, useRef, useState, type FormEvent } from 'react';
import { getPortalAccessRule } from '@manacommunityapp/auth-sdk';
import { PortalAccessProvider } from '@manacommunityapp/auth-sdk/react';
import { createAnalyticsHubApi, createAuthApi, createMyAccessApi, ManaApiError, type StoredUser } from '@manacommunityapp/api-sdk';
import type { HrOrganizationSummary } from '@manacommunityapp/types';
import { AppShell, AuthPanel, Badge, Button, Card, CardContent, MyAccessView, NotificationBanner, PageHeader, PortalAnalyticsHubView, Select, Spinner, UserProfileMenu } from '@manacommunityapp/ui-kit';
import { api, onUnauthorized, workforceApi } from './lib/api';
import { getOrgHrAccess, isWorkforceKnownRoute, resolveWorkforceRoute } from './lib/access';
import OverviewPage from './OverviewPage';
import DirectoryAttendancePage from './DirectoryAttendancePage';
import SkillPassportPage from './SkillPassportPage';
import WorkforcePoolPage from './WorkforcePoolPage';
import JobBoardPage from './JobBoardPage';
import DutyHandoverPage from './DutyHandoverPage';
import IntegrationsPage from './IntegrationsPage';
import ForecastingPage from './ForecastingPage';
import WorkforceHrOpsPage from './WorkforceHrOpsPage';
import WorkforceTalentOpsPage, { type TalentOpsTab } from './WorkforceTalentOpsPage';
import './index.css';

const TALENT_OPS_TABS = new Set<TalentOpsTab>(['assets', 'helpdesk', 'learning', 'performance', 'recruitment', 'reports', 'org-chart']);

const portalName = 'Mana Workforce';
const auth = createAuthApi(api);
const myAccess = createMyAccessApi(api);
const analyticsApi = createAnalyticsHubApi(api);
const workforceRule = getPortalAccessRule('workforce');

const navGroups = [
  {
    id: 'core-hrm',
    title: 'Core HRM',
    items: [
      { id: 'overview', label: 'Overview', href: '/' },
      { id: 'directory', label: 'Directory & Attendance', href: '/directory' },
      { id: 'hr-ops', label: 'Payroll, Leaves & Compliance', href: '/hr-ops' },
    ],
  },
  {
    id: 'talent-workplace',
    title: 'Talent & Workplace',
    items: [
      { id: 'assets', label: 'Assets', href: '/assets' },
      { id: 'helpdesk', label: 'Helpdesk & Notices', href: '/helpdesk' },
      { id: 'learning', label: 'Learning', href: '/learning' },
      { id: 'performance', label: 'Performance', href: '/performance' },
      { id: 'recruitment', label: 'Recruitment', href: '/recruitment' },
      { id: 'reports', label: 'Reports', href: '/reports' },
      { id: 'org-chart', label: 'Org Chart', href: '/org-chart' },
    ],
  },
  {
    id: 'workforce-360',
    title: 'Workforce 360',
    items: [
      { id: 'skill-passport', label: 'Skill Passport', href: '/skill-passport' },
      { id: 'workforce-pool', label: 'Workforce Pool', href: '/workforce-pool' },
      { id: 'job-board', label: 'Job Board', href: '/job-board' },
      { id: 'duty-handover', label: 'Duty Handover', href: '/duty-handover' },
      { id: 'integrations', label: 'Integrations', href: '/integrations' },
      { id: 'forecasting', label: 'Forecasting', href: '/forecasting' },
      { id: 'analytics', label: 'Analytics Hub', href: '/analytics' },
    ],
  },
];

type Session =
  | { status: 'loading' }
  | { status: 'signed-out' }
  | { status: 'ready'; user: StoredUser }
  | { status: 'error'; message: string };

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}

function WorkforceWorkspace({ user, onLogout, busy }: { user: StoredUser; onLogout(): void; busy: boolean }) {
  const [pathname, setPathname] = useState(() => (isWorkforceKnownRoute(window.location.pathname) ? window.location.pathname : '/'));
  const [organizations, setOrganizations] = useState<HrOrganizationSummary[]>([]);
  const [activeOrgId, setActiveOrgId] = useState<number | null>(null);

  useEffect(() => {
    const sync = () => setPathname(isWorkforceKnownRoute(window.location.pathname) ? window.location.pathname : '/');
    window.addEventListener('popstate', sync);
    if (!isWorkforceKnownRoute(window.location.pathname)) window.history.replaceState(null, '', '/');
    return () => window.removeEventListener('popstate', sync);
  }, []);

  useEffect(() => {
    let active = true;
    workforceApi.getMyOrganizations()
      .then((orgs) => {
        if (!active) return;
        setOrganizations(orgs);
        if (orgs.length > 0) setActiveOrgId((prev) => (prev && orgs.some((o) => o.id === prev) ? prev : (orgs.find((o) => o.myRole) ?? orgs[0]).id));
      })
      .catch(() => {
        if (active) setOrganizations([]);
      });
    return () => { active = false; };
  }, []);

  // The server decides by the HR role held in each organisation, not by society roles, so the buttons follow it too.
  const myRole = organizations.find((org) => org.id === activeOrgId)?.myRole;
  const { isHr, isManager } = getOrgHrAccess(myRole);

  const navigate = (href: string) => {
    if (window.location.pathname !== href) window.history.pushState(null, '', href);
    setPathname(href);
  };

  const activeItemId = resolveWorkforceRoute(pathname);

  return (
    <PortalAccessProvider
      portal="workforce"
      subject={user}
      rule={workforceRule}
      fallback={<main className="grid min-h-screen place-items-center"><Spinner label="Verifying workforce access" /></main>}
      denied={(decision) => (
        <main className="mx-auto grid min-h-screen max-w-xl place-items-center p-6">
          <Card>
            <CardContent className="space-y-4 p-6">
              <PageHeader title="Workforce portal unavailable" description={decision.message} />
              {decision.reason === 'role_or_permission_required' ? <MyAccessView client={myAccess} /> : null}
              <Button variant="outline" onClick={onLogout} disabled={busy}>Sign out</Button>
            </CardContent>
          </Card>
        </main>
      )}
    >
      <AppShell
        brand={<span className="font-bold tracking-tight text-white">Mana</span>}
        portalName={portalName}
        sidebarVariant="brand"
        activeItemId={activeItemId}
        navGroups={navGroups}
        onNavigate={(item) => { if (item.href) navigate(item.href); }}
        headerActions={
          <div className="flex flex-wrap items-center gap-3">
            {organizations.length > 0 ? (
              <Select
                id="active-hrm-org"
                aria-label="Active organisation"
                className="w-52"
                value={activeOrgId ?? ''}
                onChange={(e) => setActiveOrgId(e.target.value ? Number(e.target.value) : null)}
              >
                {organizations.map((org) => (
                  <option key={org.id} value={org.id}>{org.organizationName}</option>
                ))}
              </Select>
            ) : null}
            <Badge variant={myRole ? 'success' : 'default'}>{isManager ? 'HR / Manager' : myRole ? 'Employee' : 'No HR role here'}</Badge>
          </div>
        }
        userMenu={
          <UserProfileMenu
            name={user.fullName || user.email || String(user.userId)}
            email={user.email}
            roleLabel={isManager ? 'HR / Manager' : myRole ? 'Employee' : (user.role || 'Workforce')}
            contextLabel={organizations.find((org) => org.id === activeOrgId)?.organizationName || 'Workforce workspace'}
            onLogout={onLogout}
            busy={busy}
          />
        }
      >
        {activeItemId === 'directory' ? (
          <DirectoryAttendancePage orgId={activeOrgId} isManager={isManager} />
        ) : activeItemId === 'hr-ops' ? (
          <WorkforceHrOpsPage orgId={activeOrgId} isManager={isManager} isHr={isHr} />
        ) : TALENT_OPS_TABS.has(activeItemId as TalentOpsTab) ? (
          <WorkforceTalentOpsPage orgId={activeOrgId} isManager={isManager} isHr={isHr} initialTab={activeItemId as TalentOpsTab} />
        ) : activeItemId === 'skill-passport' ? (
          <SkillPassportPage />
        ) : activeItemId === 'workforce-pool' ? (
          <WorkforcePoolPage orgId={activeOrgId} isManager={isManager} />
        ) : activeItemId === 'job-board' ? (
          <JobBoardPage orgId={activeOrgId} isManager={isManager} />
        ) : activeItemId === 'duty-handover' ? (
          <DutyHandoverPage orgId={activeOrgId} isManager={isManager} />
        ) : activeItemId === 'integrations' ? (
          <IntegrationsPage orgId={activeOrgId} isManager={isManager} />
        ) : activeItemId === 'forecasting' ? (
          <ForecastingPage orgId={activeOrgId} isManager={isManager} />
        ) : activeItemId === 'analytics' ? (
          <PortalAnalyticsHubView
            client={analyticsApi}
            pathname={pathname}
            onNavigate={navigate}
            title="Workforce & HR Analytics"
            description="Organisation attendance, leaves, payroll metrics, and personal work history."
          />
        ) : (
          <OverviewPage orgId={activeOrgId} organizations={organizations} isManager={isManager} onNavigate={navigate} />
        )}
      </AppShell>
    </PortalAccessProvider>
  );
}

export default function App() {
  const [session, setSession] = useState<Session>({ status: 'loading' });
  const [sessionNotice, setSessionNotice] = useState('');
  const sessionStatusRef = useRef<Session['status']>('loading');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    sessionStatusRef.current = session.status;
  }, [session.status]);

  useEffect(() => {
    return onUnauthorized(() => {
      if (sessionStatusRef.current !== 'ready') return;
      sessionStatusRef.current = 'signed-out';
      setSessionNotice('Your session expired. Please sign in again.');
      setSession({ status: 'signed-out' });
    });
  }, []);

  useEffect(() => {
    let active = true;
    auth.getMe()
      .then((user) => { if (active) setSession({ status: 'ready', user }); })
      .catch((cause: unknown) => {
        if (!active) return;
        if (cause instanceof ManaApiError && cause.status === 401) setSession({ status: 'signed-out' });
        else setSession({ status: 'error', message: errorMessage(cause) });
      });
    return () => { active = false; };
  }, []);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await auth.login({ identifier: identifier.trim(), password });
      setPassword('');
      setSession({ status: 'ready', user: await auth.getMe() });
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    setBusy(true);
    try {
      await auth.logout();
    } catch {
      /* ignore expired session */
    }
    setSessionNotice('');
    setSession({ status: 'signed-out' });
    setBusy(false);
  }

  if (session.status === 'loading') return <main className="grid min-h-screen place-items-center"><Spinner label="Checking your Mana session" /></main>;
  if (session.status === 'error') {
    return (
      <main className="mx-auto grid min-h-screen max-w-xl place-items-center p-6">
        <Card><CardContent className="space-y-4 p-6"><PageHeader title="Could not verify your session" description={session.message} /><Button onClick={() => window.location.reload()}>Try again</Button></CardContent></Card>
      </main>
    );
  }
  if (session.status === 'signed-out') {
    return (
      <AuthPanel
        title="Sign in to Mana Workforce"
        description="Use your Mana account to access HR administration, self-service, and Workforce 360."
        auth={auth}
        signUpNote="New accounts start as standard Mana members. After signing in, submit an access request or ask your HR administrator for workforce access."
        notice={sessionNotice || undefined}
        onAuthenticated={async () => {
          setSessionNotice('');
          setSession({ status: 'ready', user: await auth.getMe() });
        }}
      />
    );
  }

  return <WorkforceWorkspace user={session.user} onLogout={() => void handleLogout()} busy={busy} />;
}
