import { useEffect, useRef, useState, type ReactNode } from 'react';
import { getPortalAccessRule } from '@manacommunityapp/auth-sdk';
import { PortalAccessProvider } from '@manacommunityapp/auth-sdk/react';
import { createAnalyticsHubApi, createAuthApi, createMyAccessApi, createNodApi, listPortalNodModules, NOD_PORTAL_PROFILES, resolveNodModuleContext, ManaApiError, type StoredUser } from '@manacommunityapp/api-sdk';
import type { HrOrganizationSummary } from '@manacommunityapp/types';
import { AppShell, AuthPanel, Badge, Button, Card, CardContent, MyAccessView, NodModuleDrawerButton, PortalAnalyticsHubView, Select, Spinner, UserProfileMenu } from '@manacommunityapp/ui-kit';
import { api, onUnauthorized, workforceApi } from './lib/api';
import { getOrgHrAccess, isWorkforceKnownRoute, resolveWorkforceRoute } from './lib/access';
import {
  AnalyticsIcon,
  BadgeIcon,
  BoxIcon,
  BriefcaseIcon,
  ClockIcon,
  CloudOffIcon,
  DashboardIcon,
  ForecastIcon,
  HubIcon,
  LockIcon,
  OrgTreeIcon,
  PaymentsIcon,
  SchoolIcon,
  StorefrontIcon,
  SupportIcon,
  SwapIcon,
  UsersIcon,
} from './components/Icons';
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
const portalId = 'workforce' as const;
const auth = createAuthApi(api);
const myAccess = createMyAccessApi(api);
const analyticsApi = createAnalyticsHubApi(api);
const nodApi = createNodApi(api);
const nodProfile = NOD_PORTAL_PROFILES[portalId];
const nodModules = listPortalNodModules(portalId);
const workforceRule = getPortalAccessRule('workforce');

const navGroups = [
  {
    id: 'core-hrm',
    title: 'Core HRM',
    items: [
      { id: 'overview', label: 'Overview', href: '/', icon: <DashboardIcon size={16} /> },
      { id: 'directory', label: 'Directory & Attendance', href: '/directory', icon: <UsersIcon size={16} /> },
      { id: 'hr-ops', label: 'Payroll, Leaves & Compliance', href: '/hr-ops', icon: <PaymentsIcon size={16} /> },
    ],
  },
  {
    id: 'talent-workplace',
    title: 'Talent & Workplace',
    items: [
      { id: 'assets', label: 'Assets', href: '/assets', icon: <BoxIcon size={16} /> },
      { id: 'helpdesk', label: 'Helpdesk & Notices', href: '/helpdesk', icon: <SupportIcon size={16} /> },
      { id: 'learning', label: 'Learning', href: '/learning', icon: <SchoolIcon size={16} /> },
      { id: 'performance', label: 'Performance', href: '/performance', icon: <ForecastIcon size={16} /> },
      { id: 'recruitment', label: 'Recruitment', href: '/recruitment', icon: <BriefcaseIcon size={16} /> },
      { id: 'reports', label: 'Reports', href: '/reports', icon: <AnalyticsIcon size={16} /> },
      { id: 'org-chart', label: 'Org Chart', href: '/org-chart', icon: <OrgTreeIcon size={16} /> },
    ],
  },
  {
    id: 'workforce-360',
    title: 'Workforce 360',
    items: [
      { id: 'skill-passport', label: 'Skill Passport', href: '/skill-passport', icon: <BadgeIcon size={16} /> },
      { id: 'workforce-pool', label: 'Workforce Pool', href: '/workforce-pool', icon: <ClockIcon size={16} /> },
      { id: 'job-board', label: 'Job Board', href: '/job-board', icon: <StorefrontIcon size={16} /> },
      { id: 'duty-handover', label: 'Duty Handover', href: '/duty-handover', icon: <SwapIcon size={16} /> },
      { id: 'integrations', label: 'Integrations', href: '/integrations', icon: <HubIcon size={16} /> },
      { id: 'forecasting', label: 'Forecasting', href: '/forecasting', icon: <ForecastIcon size={16} /> },
      { id: 'analytics', label: 'Analytics Hub', href: '/analytics', icon: <AnalyticsIcon size={16} /> },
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

function BrandTile({ size = 'md' }: { size?: 'sm' | 'md' }) {
  return (
    <span
      aria-hidden="true"
      className={
        size === 'sm'
          ? 'inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--primary)] text-xs font-bold text-white shadow-xs'
          : 'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--primary)] text-sm font-bold text-white shadow-xs'
      }
    >
      M
    </span>
  );
}

function AccessStateShell({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[var(--background)] p-4 sm:p-6">
      <div className="w-full max-w-md space-y-5">
        <div className="flex items-center justify-center gap-3">
          <BrandTile size="md" />
          <span className="font-heading text-lg font-bold tracking-tight text-[var(--foreground)]">{portalName}</span>
        </div>
        {children}
      </div>
    </main>
  );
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
      fallback={
        <AccessStateShell>
          <Card>
            <CardContent className="flex flex-col items-center gap-4 p-6 text-center">
              <Spinner label="Verifying workforce access" />
              <p className="text-sm text-[var(--muted-foreground)]">Checking organisation memberships and HR permissions…</p>
            </CardContent>
          </Card>
        </AccessStateShell>
      }
      denied={(decision) => (
        <AccessStateShell>
          <Card>
            <CardContent className="space-y-5 p-6">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--mana-warning-container)] text-[var(--mana-on-warning-container)]">
                  <LockIcon size={18} />
                </div>
                <div className="space-y-1">
                  <h1 className="font-heading text-lg font-bold text-[var(--foreground)]">Workforce portal unavailable</h1>
                  <p className="text-sm text-[var(--muted-foreground)]">{decision.message}</p>
                </div>
              </div>
              {decision.reason === 'role_or_permission_required' ? <MyAccessView client={myAccess} /> : null}
              <Button variant="outline" className="w-full" onClick={onLogout} disabled={busy}>Sign out</Button>
            </CardContent>
          </Card>
        </AccessStateShell>
      )}
    >
      <AppShell
        brand={
          <span className="flex items-center gap-2.5 text-white">
            <BrandTile size="sm" />
            <span className="font-bold tracking-tight">Mana</span>
          </span>
        }
        portalName={portalName}
        sidebarVariant="brand"
        activeItemId={activeItemId}
        navGroups={navGroups}
        onNavigate={(item) => { if (item.href) navigate(item.href); }}
        headerActions={
          <div className="flex flex-wrap items-center gap-2.5">
            {organizations.length > 0 ? (
              <Select
                id="active-hrm-org"
                aria-label="Active organisation"
                className="h-9 w-48 sm:w-56 bg-[var(--card)]"
                value={activeOrgId ?? ''}
                onChange={(e) => setActiveOrgId(e.target.value ? Number(e.target.value) : null)}
              >
                {organizations.map((org) => (
                  <option key={org.id} value={org.id}>{org.organizationName}</option>
                ))}
              </Select>
            ) : null}
            <Badge
              variant={myRole ? (isManager ? 'primary' : 'success') : 'default'}
              className="hidden sm:inline-flex"
            >
              {isManager ? 'HR / Manager' : myRole ? 'Employee' : 'No HR role here'}
            </Badge>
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
            filterModules={(list) => {
              const preferred = list.filter((m) => ['hr', 'my-work'].includes(m.key));
              return preferred.length > 0 ? preferred : list;
            }}
            resolveLink={(link) => {
              if (!link) return null;
              const p = link.split(/[?#]/, 1)[0].replace(/\/+$/, '') || '/';
              if (p === '/hrm' || p === '/attendance' || p === '/staff') return '/directory';
              if (p === '/staff/payroll' || p === '/finance') return '/hr-ops';
              if (p === '/workforce') return '/workforce-pool';
              if (p === '/helpdesk' || p === '/notices') return '/helpdesk';
              if (p === '/jobs') return '/job-board';
              if (p === '/reports') return '/reports';
              return null;
            }}
          />
        ) : (
          <OverviewPage orgId={activeOrgId} organizations={organizations} isManager={isManager} onNavigate={navigate} />
        )}
      </AppShell>
      <NodModuleDrawerButton
        variant="floating"
        client={nodApi}
        appId={nodProfile.id}
        portalName={nodProfile.name}
        skillName={nodProfile.skill}
        activeModule={resolveNodModuleContext(portalId, pathname)}
        modules={nodModules}
        reviewerName={user.fullName || user.email}
        guardrails={nodProfile.guardrails}
      />
    </PortalAccessProvider>
  );
}

export default function App() {
  const [session, setSession] = useState<Session>({ status: 'loading' });
  const [sessionNotice, setSessionNotice] = useState('');
  const sessionStatusRef = useRef<Session['status']>('loading');
  const [busy, setBusy] = useState(false);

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

  if (session.status === 'loading') {
    return (
      <AccessStateShell>
        <Card>
          <CardContent className="flex flex-col items-center gap-4 p-7 text-center">
            <Spinner label="Verifying your session" />
            <div className="space-y-1">
              <h1 className="font-heading text-base font-bold text-[var(--foreground)]">Verifying your session</h1>
              <p className="text-sm text-[var(--muted-foreground)]">Checking organisation memberships and HR permissions…</p>
            </div>
          </CardContent>
        </Card>
      </AccessStateShell>
    );
  }

  if (session.status === 'error') {
    return (
      <AccessStateShell>
        <Card>
          <CardContent className="space-y-5 p-6">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--mana-danger-container)] text-[var(--mana-on-danger-container)]">
                <CloudOffIcon size={18} />
              </div>
              <div className="space-y-1">
                <h1 className="font-heading text-lg font-bold text-[var(--foreground)]">Unable to verify session</h1>
                <p className="text-sm text-[var(--muted-foreground)]">{session.message}</p>
              </div>
            </div>
            <Button className="w-full" onClick={() => window.location.reload()}>Retry Verification</Button>
          </CardContent>
        </Card>
      </AccessStateShell>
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
