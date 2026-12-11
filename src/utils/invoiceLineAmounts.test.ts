import { describe, expect, it } from 'vitest';
import { invoiceLineAmounts } from './invoiceLineAmounts';

describe('Invoice line amounts', () => {
  it('adds exclusive tax, extracts inclusive tax, and rounds each line to cents', () => {
    expect(invoiceLineAmounts(2000, 16, 'exclusive')).toEqual({ net: 2000, tax: 320 });
    expect(invoiceLineAmounts(2000, 16, 'inclusive')).toEqual({ net: 1724.14, tax: 275.86 });
    expect(invoiceLineAmounts(0.10, 16, 'exclusive')).toEqual({ net: 0.10, tax: 0.02 });
  });
});
