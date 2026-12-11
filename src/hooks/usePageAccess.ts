import { useAuth } from '../contexts/AuthContext';

export function usePageAccess() {
  const { user, hasPermission } = useAuth();
  const role = user?.roleName?.toLowerCase();
  const isAdmin = role === 'admin';
  const isStaff = isAdmin || role === 'manager';
  const generalLedger = isAdmin || hasPermission('view_journal_entries');
  const reportViewer = isStaff && (isAdmin || hasPermission('view_reports'));
  const trialBalance = isStaff && generalLedger;

  return {
    reports: generalLedger || reportViewer,
    generalLedger,
    reportViewer,
    trialBalance,
    openingBalance: isStaff && generalLedger,
    approval: isStaff && (isAdmin || hasPermission('view_activity')),
  };
}

export type PageAccess = keyof ReturnType<typeof usePageAccess>;
