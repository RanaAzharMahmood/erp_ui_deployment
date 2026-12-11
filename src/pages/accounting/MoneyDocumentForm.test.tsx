import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import MoneyDocumentForm from './MoneyDocumentForm';

vi.mock('../../contexts/AuthContext', () => ({ useAuth: () => ({ user: { roleName: 'manager' }, hasPermission: () => false }) }));
vi.mock('../../contexts/CompanyContext', () => ({ useCompany: () => ({ selectedCompany: { id: 9 } }) }));
vi.mock('../../hooks', () => ({ useCompanies: () => ({ companies: [] }) }));
afterEach(() => { vi.unstubAllGlobals(); });

const cases = [
  { kind: 'expense', resource: 'expenses', record: { expenseNumber: 'EXP-1', accountId: 42, paymentMethod: 'cash', taxAmount: 3.2 } },
  { kind: 'deposit', resource: 'bank-deposits', record: { depositNumber: 'DEP-1', sourceAccountId: 42, bankAccountId: 7, status: 'pending' } },
  { kind: 'payment', resource: 'other-payments', record: { paymentNumber: 'PAY-1', accountId: 42, paymentMethod: 'cash', payeeType: 'other', payeeName: 'Supplier' } },
] as const;

it.each(cases)('loads legacy $kind amounts and updates the same document', async ({ kind, resource, record }) => {
  const writes: Array<{ path: string; method: string; body: Record<string, unknown> }> = [];
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const path = new URL(url).pathname;
    const method = init.method ?? 'GET';
    const options = { accounts: [{ id: 42, accountCode: '6900', accountName: 'Office' }], banks: [{ id: 7, accountName: 'Business', accountNumber: '001' }] };
    if (method !== 'GET') writes.push({ path, method, body: JSON.parse(String(init.body)) });
    const data = path.endsWith('/account-options') ? options : {
      id: 12, companyId: 9, date: '2026-12-12', amount: 20, description: 'Office stationery', status: 'draft', ...record,
    };
    return new Response(JSON.stringify({ success: true, data }));
  });
  render(<MemoryRouter initialEntries={['/edit/12']}>
    <Routes><Route path="/edit/:id" element={<MoneyDocumentForm kind={kind} />} /></Routes>
  </MemoryRouter>);
  const amount = await screen.findByRole('spinbutton', { name: /line 1 amount/i });
  expect(amount).toHaveValue(20);
  fireEvent.change(amount, { target: { value: '5' } });
  const save = screen.getByRole('button', { name: 'Save changes' });
  await waitFor(() => expect(save).toBeEnabled());
  fireEvent.click(save);
  await waitFor(() => expect(writes).toEqual([{
    path: '/v1/api/' + resource + '/12', method: 'PUT',
    body: expect.objectContaining({ amount: 5, companyId: 9, breakdown: { lines: [{ amount: 5, description: '' }], discount: 0 } }),
  }]));
});
