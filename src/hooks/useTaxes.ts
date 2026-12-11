import { useCallback, useEffect, useState } from 'react';
import { getTaxesApi, Tax } from '../generated/api/client';

export const useTaxes = (activeOnly = true, companyId?: number | '') => {
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{
    companyId?: number;
    activeOnly: boolean;
    taxes: Tax[];
    error: string | null;
  }>();
  const refetch = useCallback(() => setRevision(value => value + 1), []);

  useEffect(() => {
    if (companyId === '') return;
    let current = true;
    setResult(undefined);
    getTaxesApi().getAll({ isActive: activeOnly, companyId }).then(({ data }) => {
      if (!current) return;
      const taxes = companyId === undefined ? data : data.filter(tax => tax.companyId === companyId && tax.isActive === activeOnly);
      setResult({ companyId, activeOnly, taxes, error: null });
    }).catch((err: unknown) => {
      if (current) setResult({ companyId, activeOnly, taxes: [], error: err instanceof Error ? err.message : 'Failed to load taxes' });
    });
    return () => { current = false; };
  }, [activeOnly, companyId, revision]);

  const match = result && result.companyId === companyId && result.activeOnly === activeOnly ? result : undefined;
  return { taxes: match?.taxes ?? [], loading: companyId !== '' && !match, error: match?.error ?? null, refetch };
};
