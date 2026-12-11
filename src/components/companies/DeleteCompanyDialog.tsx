import { useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle } from '@mui/material';
import { getCompaniesApi } from '../../generated/api/client';

interface Props {
  company: { id: number; name: string; isActive: boolean };
  onClose: () => void;
  onComplete: (result: 'deleted' | 'inactive') => void;
}

export default function DeleteCompanyDialog({ company, onClose, onComplete }: Props) {
  const [reason, setReason] = useState('');
  const [blockers, setBlockers] = useState<Array<{ label: string; count: number }>>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (busy) return;
    setBusy(true);
    setError('');
    const api = getCompaniesApi();
    try {
      if (reason) {
        await api.v1ApiCompaniesIdPut({ isActive: false }, company.id);
        onComplete('inactive');
      } else {
        await api.v1ApiCompaniesIdDelete(company.id);
        onComplete('deleted');
      }
    } catch (err) {
      const response = err instanceof Response ? err : undefined;
      const body = await response?.json().catch(() => null);
      if (!reason && response?.status === 409) {
        setBlockers(body?.data?.blockers ?? []);
        setReason(body?.message || 'This company has linked records.');
      } else {
        setError(body?.message || 'The request failed. Please try again.');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onClose={busy ? undefined : onClose} aria-labelledby="company-delete-title" maxWidth="sm" fullWidth>
      <DialogTitle id="company-delete-title">
        {reason ? 'Company deletion blocked' : `Delete ${company.name}?`}
      </DialogTitle>
      <DialogContent>
        <DialogContentText>
          {blockers.length > 0 ? `${company.name} has linked records.` : reason || `Deleting ${company.name} will permanently remove the company and its unused default accounts.`}
        </DialogContentText>
        {blockers.length > 0 && (
          <ul>
            {blockers.map(({ label, count }) => <li key={label}>{label} ({count})</li>)}
          </ul>
        )}
        {reason && company.isActive && (
          <DialogContentText sx={{ mt: 2 }}>Setting the company inactive keeps its records and history.</DialogContentText>
        )}
        {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={busy}>{reason ? 'Close' : 'Cancel'}</Button>
        {(!reason || company.isActive) && (
          <Button variant="contained" color={reason ? 'primary' : 'error'} onClick={submit} disabled={busy}>
            {reason ? 'Set inactive' : 'Delete'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
