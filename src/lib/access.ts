export const WORKFORCE_ROUTE_TO_ID: Record<string, string> = {
  '/': 'overview',
  '/directory': 'directory',
  '/hr-ops': 'hr-ops',
  '/assets': 'assets',
  '/helpdesk': 'helpdesk',
  '/learning': 'learning',
  '/performance': 'performance',
  '/recruitment': 'recruitment',
  '/reports': 'reports',
  '/org-chart': 'org-chart',
  '/skill-passport': 'skill-passport',
  '/workforce-pool': 'workforce-pool',
  '/job-board': 'job-board',
  '/duty-handover': 'duty-handover',
  '/integrations': 'integrations',
  '/forecasting': 'forecasting',
  '/analytics': 'analytics',
};

export function isWorkforceKnownRoute(pathname: string): boolean {
  return Object.hasOwn(WORKFORCE_ROUTE_TO_ID, pathname) || pathname.startsWith('/analytics/');
}

export function resolveWorkforceRoute(pathname: string): string {
  if (pathname === '/analytics' || pathname.startsWith('/analytics/')) return 'analytics';
  return Object.hasOwn(WORKFORCE_ROUTE_TO_ID, pathname) ? WORKFORCE_ROUTE_TO_ID[pathname] : 'overview';
}

/**
 * Mirrors the server contract: access is scoped to the user's HR role in the selected
 * organisation, never to society-level roles.
 */
export function getOrgHrAccess(myRole?: string | null): { isHr: boolean; isManager: boolean } {
  const isHr = myRole === 'HR_ADMIN' || myRole === 'HR_MANAGER';
  return { isHr, isManager: isHr || myRole === 'MANAGER' };
}
