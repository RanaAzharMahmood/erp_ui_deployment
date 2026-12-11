import { DocumentBreakdown, fetchWithCredentials } from '../../generated/api/client';

const base = import.meta.env.VITE_API_URL || import.meta.env.REACT_APP_API_URL || 'http://localhost:8000';

async function request<T>(path: string, method = 'GET', body?: unknown): Promise<{ success: boolean; data: T; requiresApproval?: boolean }> {
  const response = await fetchWithCredentials(`${base}/v1/api/${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const result = await response.json();
  if (!response.ok || !result.success) throw new Error(result.message || 'Request failed');
  return result;
}

export interface AccountOptions {
  accounts: Array<{ id: number; accountCode: string; accountName: string }>;
  banks: Array<{ id: number; accountNumber: string; accountName: string }>;
}
export function getMoneyAccountOptions(resource: string, companyId: number) {
  return request<AccountOptions>(`${resource}/account-options?companyId=${companyId}`);
}

export interface OtherPaymentInput {
  breakdown?: DocumentBreakdown | null;
  date: string;
  payeeType: 'vendor' | 'employee' | 'other';
  payeeName: string;
  accountId: number;
  bankAccountId?: number;
  amount: number;
  paymentMethod: 'cash' | 'bank' | 'cheque';
  chequeNumber?: string;
  reference?: string;
  description?: string;
  companyId: number;
}
interface OtherPayment extends OtherPaymentInput {
  id: number;
  paymentNumber: string;
  payeeId?: number;
  status: 'draft' | 'approved' | 'paid' | 'void';
  companyName?: string;
  createdAt: string;
}
export const otherPaymentsApi = {
  get: (id: number) => request<OtherPayment>(`other-payments/${id}`),
  async list(companyId?: number) {
    const rows: OtherPayment[] = [];
    let total: number;
    do {
      const params = new URLSearchParams({ offset: String(rows.length), limit: '100', isActive: 'true' });
      if (companyId) params.set('companyId', String(companyId));
      const { data } = await request<{ data: OtherPayment[]; total: number }>(`other-payments?${params}`);
      rows.push(...data.data);
      total = data.total;
      if (!data.data.length) break;
    } while (rows.length < total);
    return rows;
  },
  create: (body: OtherPaymentInput) => request<OtherPayment>('other-payments', 'POST', body),
  update: (id: number, body: OtherPaymentInput) => request<OtherPayment>(`other-payments/${id}`, 'PUT', body),
  transition: (id: number, action: 'approve' | 'pay' | 'void') =>
    request<OtherPayment>(`other-payments/${id}/${action}`, 'POST'),
  remove: (id: number) => request<null>(`other-payments/${id}`, 'DELETE'),
};
