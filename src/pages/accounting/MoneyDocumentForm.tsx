import { FormEvent, useEffect, useState } from 'react';
import { Alert, Box, Button, Grid, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useNavigate, useParams } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader';
import { useCompany } from '../../contexts/CompanyContext';
import { useAuth } from '../../contexts/AuthContext';
import { useCompanies } from '../../hooks';
import { DocumentBreakdown, getBankDepositsApi, getExpensesApi, getTaxesApi, Tax } from '../../generated/api/client';
import { AccountOptions, getMoneyAccountOptions, otherPaymentsApi, OtherPaymentInput } from '../../services/api/moneyDocuments';
import { submissionMessage } from '../../utils/submissionMessage';

const documents = {
  expense: { title: 'Expense', list: '/account/expense', resource: 'expenses' },
  deposit: { title: 'Deposit', list: '/account/bank-deposit', resource: 'bank-deposits' },
  payment: { title: 'Other Payment', list: '/account/other-payments', resource: 'other-payments' },
};
type Kind = keyof typeof documents;
type Line = { key: number; description: string; amount: string };
const firstLine: Line = { key: 1, description: '', amount: '' };
function readBreakdown(value: { amount: number; breakdown?: DocumentBreakdown | null }) {
  const rows = value.breakdown?.lines ?? [{ description: '', amount: value.amount }];
  return {
    lines: rows.map((row, index) => ({ key: index + 1, description: row.description, amount: String(row.amount) })),
    discount: String(value.breakdown?.discount ?? 0),
  };
}
const emptyForm = {
  company: '', account: '', bank: '', date: '', lines: [firstLine], discount: '0', tax: '0', method: 'cash',
  description: '', reference: '', depositedBy: '', payee: '', payeeType: 'other' as OtherPaymentInput['payeeType'],
  cheque: '', number: '', status: '', linkedPayee: false,
};
type Form = typeof emptyForm;

export default function MoneyDocumentForm({ kind }: { kind: Kind }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, hasPermission } = useAuth();
  const { selectedCompany } = useCompany();
  const { companies } = useCompanies();
  const admin = user?.roleName.toLowerCase() === 'admin';
  const { title, resource, list } = documents[kind];
  const [form, setForm] = useState<Form>(emptyForm);
  const [loadedKey, setLoadedKey] = useState('');
  const key = kind + '/' + (id ?? 'new');
  const [options, setOptions] = useState<AccountOptions>({ accounts: [], banks: [] });
  const [optionKey, setOptionKey] = useState('');
  const [taxes, setTaxes] = useState<Tax[]>([]);
  const [taxId, setTaxId] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);
  const mayReadTaxes = admin || hasPermission('view_taxes');

  useEffect(() => {
    let current = true;
    setLoadedKey('');
    setError('');
    setSuccess('');
    setSaving(false);
    setTaxId('');
    const fresh = { ...emptyForm, company: admin ? '' : String(selectedCompany?.id ?? ''), date: new Date().toLocaleDateString('en-CA') };
    async function load() {
      let data: Form = fresh;
      if (id && kind === 'expense') {
        const { data: e } = await getExpensesApi().getById(Number(id));
        data = { ...fresh, number: e.expenseNumber, status: e.status, company: String(e.companyId ?? ''), account: String(e.accountId || ''),
          bank: String(e.bankAccountId ?? ''), date: e.date.slice(0, 10), ...readBreakdown(e), tax: String(e.taxAmount),
          method: e.paymentMethod, description: e.description ?? '', reference: e.reference ?? '' };
      } else if (id && kind === 'deposit') {
        const { data: d } = await getBankDepositsApi().getById(Number(id));
        data = { ...fresh, number: d.depositNumber, status: d.status, company: String(d.companyId), account: String(d.sourceAccountId ?? ''),
          bank: String(d.bankAccountId), date: d.date.slice(0, 10), ...readBreakdown(d), depositedBy: d.depositedBy ?? '',
          description: d.description ?? '', reference: d.reference ?? '' };
      } else if (id) {
        const { data: p } = await otherPaymentsApi.get(Number(id));
        data = { ...fresh, number: p.paymentNumber, status: p.status, company: String(p.companyId ?? ''), account: String(p.accountId),
          bank: String(p.bankAccountId ?? ''), date: p.date.slice(0, 10), ...readBreakdown(p), method: p.paymentMethod,
          description: p.description ?? '', reference: p.reference ?? '', payee: p.payeeName, payeeType: p.payeeType,
          cheque: p.chequeNumber ?? '', linkedPayee: Boolean(p.payeeId) };
      }
      if (current) { setForm(data); setLoadedKey(key); }
    }
    load().catch(err => { if (current) setError(err.message || 'Could not load the record'); });
    return () => { current = false; };
  }, [id, kind, key, admin, selectedCompany?.id]);

  useEffect(() => {
    let current = true;
    setOptions({ accounts: [], banks: [] });
    setOptionKey('');
    if (form.company && loadedKey === key) {
      getMoneyAccountOptions(resource, Number(form.company)).then(({ data }) => {
        if (!current) return;
        setOptions(data);
        setOptionKey(form.company);
        if (!id && kind === 'deposit') {
          const cash = data.accounts.find(a => a.accountCode === '1010');
          if (cash) setForm(f => ({ ...f, account: String(cash.id) }));
        }
      }).catch(err => { if (current) setError(err.message || 'Could not load accounts'); });
    }
    return () => { current = false; };
  }, [resource, form.company, loadedKey, key, id, kind]);

  useEffect(() => {
    let current = true;
    setTaxes([]);
    if (kind === 'expense' && mayReadTaxes && form.company) {
      getTaxesApi().getAll({ companyId: Number(form.company), isActive: true }).then(({ data }) => {
        if (current) setTaxes(data);
      }).catch(() => { /* The saved tax amount remains editable when rate lookup is unavailable. */ });
    }
    return () => { current = false; };
  }, [kind, mayReadTaxes, form.company]);

  useEffect(() => {
    if (!success) return;
    const timer = window.setTimeout(() => navigate(list), 2500);
    return () => window.clearTimeout(timer);
  }, [success, navigate, list]);

  const set = (field: Exclude<keyof Form, 'lines'>, value: string) => setForm(f => ({ ...f, [field]: value }));
  const isExpense = kind === 'expense';
  const isDeposit = kind === 'deposit';
  const needsBank = isDeposit || form.method === 'bank' || form.method === 'cheque';
  const editable = !id || form.status === (isDeposit ? 'pending' : 'draft');
  const selectedTax = taxes.find(t => String(t.id) === taxId);
  const grossCents = form.lines.reduce((sum, row) => sum + Math.round(Number(row.amount) * 100), 0);
  const baseAmount = (grossCents - Math.round(Number(form.discount) * 100)) / 100;
  const editLine = (key: number, field: 'amount' | 'description', value: string) =>
    setForm(f => ({ ...f, lines: f.lines.map(row => row.key === key ? { ...row, [field]: value } : row) }));
  const taxAmount = selectedTax ? Math.round(baseAmount * Number(selectedTax.rate)) / 100 : Number(form.tax);
  const accountValid = options.accounts.some(a => String(a.id) === form.account);
  const bankValid = !needsBank || options.banks.some(b => String(b.id) === form.bank);
  async function save(event: FormEvent) {
    event.preventDefault();
    if (saving || success || loadedKey !== key || !editable || optionKey !== form.company) return;
    if (!Number.isFinite(baseAmount) || baseAmount < 0.01) { setError('The amount after discount must be positive'); return; }
    if (!accountValid || !bankValid) { setError('Choose an active account for this company'); return; }
    setSaving(true);
    setError('');
    try {
      const shared = {
        breakdown: { lines: form.lines.map(row => ({ description: row.description, amount: Number(row.amount) })), discount: Number(form.discount) },
        date: form.date, amount: baseAmount, reference: form.reference, description: form.description,
        companyId: Number(form.company), bankAccountId: needsBank ? Number(form.bank) : undefined,
      };
      let result;
      if (isExpense) {
        const payload = { ...shared, accountId: Number(form.account), taxAmount, paymentMethod: form.method as 'cash' | 'bank' | 'credit' };
        result = id ? await getExpensesApi().update(Number(id), payload) : await getExpensesApi().create(payload);
      } else if (isDeposit) {
        const payload = { ...shared, sourceAccountId: Number(form.account), bankAccountId: Number(form.bank), depositedBy: form.depositedBy };
        result = id ? await getBankDepositsApi().update(Number(id), payload) : await getBankDepositsApi().create(payload);
      } else {
        const payload = { ...shared, accountId: Number(form.account), paymentMethod: form.method as OtherPaymentInput['paymentMethod'],
          payeeType: form.payeeType, payeeName: form.payee.trim(), chequeNumber: form.method === 'cheque' ? form.cheque : '' };
        result = id ? await otherPaymentsApi.update(Number(id), payload) : await otherPaymentsApi.create(payload);
      }
      setSuccess(submissionMessage(result, `${title} ${id ? 'updated' : 'created'} successfully`));
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to save'); }
    finally { setSaving(false); }
  }

  const field = (name: Exclude<keyof Form, 'lines'>, label: string, required = false, type = 'text') =>
    <TextField fullWidth name={name} label={label} value={form[name]} type={type} required={required}
      InputLabelProps={type === 'date' ? { shrink: true } : undefined}
      inputProps={type === 'number' ? { min: '0.01', step: '0.01' } : undefined}
      onChange={e => set(name, e.target.value)} />;
  const grid = (child: React.ReactNode) => <Grid item xs={12} sm={6}>{child}</Grid>;
  return <Box sx={{ p: 3, maxWidth: 1000, mx: 'auto' }}>
    <PageHeader title={`${id ? 'Edit' : 'Add'} ${title}${form.number ? ' · ' + form.number : ''}`} backPath={list} />
    {error && <Alert severity="error" sx={{ my: 2 }}>{error}</Alert>}
    {success && <Alert severity="success" sx={{ my: 2 }}>{success}</Alert>}
    {loadedKey === key && <>
      {!editable && <Alert severity="info">This {title.toLowerCase()} is {form.status}.</Alert>}
      <Box component="form" onSubmit={save} sx={{ bgcolor: 'background.paper', p: 3, borderRadius: 2 }}>
        <fieldset disabled={!editable || saving || Boolean(success)} style={{ border: 0, padding: 0 }}>
          <Grid container spacing={2}>
            {admin && grid(<TextField select fullWidth label="Company" required value={form.company} disabled={Boolean(id && form.company)}
              onChange={e => { setTaxId(''); setForm(f => ({ ...f, company: e.target.value, account: '', bank: '', tax: '0' })); }}>
              {companies.map(c => <MenuItem key={c.id} value={String(c.id)}>{c.name}</MenuItem>)}
            </TextField>)}
            {grid(field('date', 'Date', true, 'date'))}
            {grid(<TextField select fullWidth required label={isExpense ? 'Expense account' : isDeposit ? 'Deposit source account' : 'Debit account'}
              value={accountValid ? form.account : ''} onChange={e => set('account', e.target.value)}>
              {options.accounts.map(a => <MenuItem value={String(a.id)} key={a.id}>{a.accountCode} · {a.accountName}</MenuItem>)}
            </TextField>)}
            {!isDeposit && grid(<TextField fullWidth select label="Payment method" value={form.method} onChange={e => set('method', e.target.value)}>
              <MenuItem value="cash">Cash</MenuItem><MenuItem value="bank">Bank transfer</MenuItem>
              {isExpense ? <MenuItem value="credit">Credit card</MenuItem> : <MenuItem value="cheque">Cheque</MenuItem>}
            </TextField>)}
            {needsBank && grid(<TextField select fullWidth required label={isDeposit ? 'Receiving bank account' : 'Bank account'} value={options.banks.some(b => String(b.id) === form.bank) ? form.bank : ''} onChange={e => set('bank', e.target.value)}>
              {options.banks.map(b => <MenuItem key={b.id} value={String(b.id)}>{b.accountName} · {b.accountNumber}</MenuItem>)}
            </TextField>)}
            {kind === 'payment' && <>
              {grid(<TextField label="Payee type" select fullWidth disabled={form.linkedPayee} value={form.payeeType} onChange={e => set('payeeType', e.target.value)}>
                <MenuItem value="vendor">Vendor</MenuItem><MenuItem value="employee">Employee</MenuItem><MenuItem value="other">Other</MenuItem>
              </TextField>)}
              {grid(field('payee', 'Payee name', true))}
              {form.method === 'cheque' && grid(field('cheque', 'Cheque number'))}
            </>}
            {isDeposit && grid(field('depositedBy', 'Deposited by'))}
            {grid(field('description', isExpense ? 'Pay for' : 'Description', isExpense))}
            {grid(field('reference', 'Reference'))}
            <Grid item xs={12}><Typography variant="subtitle1">Line items</Typography></Grid>
            {form.lines.map((row, index) => <Grid item xs={12} key={row.key}>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
                <TextField label={`Line ${index + 1} description`} fullWidth value={row.description}
                  onChange={e => editLine(row.key, 'description', e.target.value)} />
                <TextField required type="number" label={`Line ${index + 1} amount (PKR)`} value={row.amount}
                  inputProps={{ step: '0.01', min: '0.01' }} onChange={e => editLine(row.key, 'amount', e.target.value)} />
                {form.lines.length > 1 && <Button onClick={() => setForm(f => ({ ...f, lines: f.lines.filter(l => l.key !== row.key) }))}>Remove</Button>}
              </Stack>
            </Grid>)}
            <Grid item xs={12}><Button onClick={() => setForm(f => ({
              ...f, lines: [...f.lines, { ...firstLine, key: Math.max(...f.lines.map(row => row.key)) + 1 }],
            }))}>Add line</Button></Grid>
            {isExpense && <>
              {grid(<TextField fullWidth label="Discount (PKR)" type="number" inputProps={{ step: '0.01', min: '0' }}
                value={form.discount} onChange={e => set('discount', e.target.value)} />)}
              {taxes.length > 0 && grid(<TextField label="Tax rate" fullWidth select value={taxId} onChange={e => setTaxId(e.target.value)}>
                <MenuItem value="">Enter amount</MenuItem>{taxes.map(t => <MenuItem key={t.id} value={String(t.id)}>{t.name} ({t.rate}%)</MenuItem>)}
              </TextField>)}
              {grid(<TextField fullWidth type="number" label="Tax amount (PKR)" value={selectedTax ? taxAmount.toFixed(2) : form.tax} disabled={Boolean(selectedTax)}
                inputProps={{ min: '0', step: '0.01' }} onChange={e => set('tax', e.target.value)} />)}
              <Grid item xs={12}><Typography>Total PKR {(baseAmount + taxAmount).toFixed(2)}</Typography></Grid>
            </>}
            {!isExpense && <Grid item xs={12}><Typography>Total PKR {baseAmount.toFixed(2)}</Typography></Grid>}
          </Grid>
          <Stack direction="row" spacing={2} sx={{ mt: 3 }}>
            <Button type="submit" variant="contained" disabled={!editable || saving || Boolean(success) || !form.company || optionKey !== form.company}>
              {id ? 'Save changes' : `Add ${title}`}
            </Button>
            <Button onClick={() => navigate(list)}>Cancel</Button>
          </Stack>
        </fieldset>
      </Box>
    </>}
  </Box>;
}
