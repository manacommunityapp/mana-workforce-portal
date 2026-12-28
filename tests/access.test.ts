import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getOrgHrAccess, isWorkforceKnownRoute, resolveWorkforceRoute } from '../src/lib/access.ts';

describe('workforce routing', () => {
  it('recognizes configured routes and analytics subpaths only', () => {
    assert.equal(isWorkforceKnownRoute('/directory'), true);
    assert.equal(isWorkforceKnownRoute('/hr-ops'), true);
    for (const route of ['/assets', '/helpdesk', '/learning', '/performance', '/recruitment', '/reports', '/org-chart']) {
      assert.equal(isWorkforceKnownRoute(route), true);
    }
    assert.equal(isWorkforceKnownRoute('/analytics/payroll'), true);
    assert.equal(isWorkforceKnownRoute('/missing'), false);
    assert.equal(isWorkforceKnownRoute('/constructor'), false);
  });

  it('falls back to overview for unknown routes', () => {
    assert.equal(resolveWorkforceRoute('/forecasting'), 'forecasting');
    assert.equal(resolveWorkforceRoute('/learning'), 'learning');
    assert.equal(resolveWorkforceRoute('/org-chart'), 'org-chart');
    assert.equal(resolveWorkforceRoute('/analytics/attendance'), 'analytics');
    assert.equal(resolveWorkforceRoute('/unknown'), 'overview');
  });
});

describe('getOrgHrAccess org-scoped RBAC', () => {
  it('grants HR and manager access only to org-level HR_ADMIN and HR_MANAGER', () => {
    assert.deepEqual(getOrgHrAccess('HR_ADMIN'), { isHr: true, isManager: true });
    assert.deepEqual(getOrgHrAccess('HR_MANAGER'), { isHr: true, isManager: true });
  });

  it('grants manager (but not HR) access to org-level MANAGER', () => {
    assert.deepEqual(getOrgHrAccess('MANAGER'), { isHr: false, isManager: true });
  });

  it('denies society-only roles, employees, and missing roles', () => {
    for (const role of ['COMMUNITY_ADMIN', 'SUPER_ADMIN', 'VENDOR', 'EMPLOYEE', 'STAFF', null, undefined, '']) {
      assert.deepEqual(getOrgHrAccess(role), { isHr: false, isManager: false });
    }
  });
});
