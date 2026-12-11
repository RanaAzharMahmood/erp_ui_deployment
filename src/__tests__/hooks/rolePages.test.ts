import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuth } from '../../contexts/AuthContext';
import { getCompaniesApi } from '../../generated/api/client';
import { useLoadCompanies } from '../../hooks/useCompanies';
import { usePageAccess } from '../../hooks/usePageAccess';

vi.mock('../../contexts/AuthContext', () => ({ useAuth: vi.fn() }));
vi.mock('../../generated/api/client', () => ({ getCompaniesApi: vi.fn() }));

const assignedCompanies = [{ id: 8, name: 'Assigned company' }];

function setRole(roleName: string, permissions: string[]) {
  vi.mocked(useAuth).mockReturnValue({
    user: { roleName },
    companies: assignedCompanies,
    hasPermission: (permission: string) => permissions.includes(permission),
  } as ReturnType<typeof useAuth>);
}

describe('Role-specific pages and company choices', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('keeps journal reports available to employees without granting staff-only pages', async () => {
    setRole('employee', ['view_reports', 'view_journal_entries', 'view_activity']);
    const { result } = renderHook(() => ({ access: usePageAccess(), load: useLoadCompanies() }));
    expect(result.current.access).toMatchObject({
      reports: true, generalLedger: true, trialBalance: false, reportViewer: false, approval: false,
    });
    expect(await result.current.load(true)).toEqual(assignedCompanies);
    expect(getCompaniesApi).not.toHaveBeenCalled();
  });

  it('allows a manager with report permission to open the viewer independently of journal access', () => {
    setRole('manager', ['view_reports']);
    const { result } = renderHook(usePageAccess);
    expect(result.current).toMatchObject({
      reports: true, generalLedger: false, trialBalance: false, reportViewer: true, approval: false,
    });
  });
});
