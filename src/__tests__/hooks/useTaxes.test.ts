import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { getTaxesApi, type Tax } from '../../generated/api/client';
import { useTaxes } from '../../hooks/useTaxes';

vi.mock('../../generated/api/client', () => ({ getTaxesApi: vi.fn() }));

describe('Invoice tax options', () => {
  it('waits for a company and ignores a previous company response arriving late', async () => {
    const tax = (id: number, companyId: number, isActive = true) => ({ id, companyId, isActive } as Tax);
    let finishFirst!: (value: { data: Tax[] }) => void;
    const first = new Promise<{ data: Tax[] }>(resolve => { finishFirst = resolve; });
    const getAll = vi.fn().mockReturnValueOnce(first).mockResolvedValueOnce({
      data: [tax(1, 1), tax(2, 2), tax(3, 2, false)],
    });
    vi.mocked(getTaxesApi).mockReturnValue({ getAll } as unknown as ReturnType<typeof getTaxesApi>);
    const { result, rerender } = renderHook(({ company }: { company: number | '' }) => useTaxes(true, company), {
      initialProps: { company: '' } as { company: number | '' },
    });
    expect(getAll).not.toHaveBeenCalled();
    rerender({ company: 1 });
    rerender({ company: 2 });
    await waitFor(() => expect(result.current.taxes.map(t => t.id)).toEqual([2]));
    await act(async () => { finishFirst({ data: [tax(1, 1)] }); });
    expect(result.current.taxes.map(t => t.id)).toEqual([2]);
    expect(getAll.mock.calls.map(([filters]) => filters)).toEqual([
      { companyId: 1, isActive: true }, { companyId: 2, isActive: true },
    ]);
  });
});
