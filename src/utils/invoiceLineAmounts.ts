import type { TaxType } from '../generated/api/client';

export function invoiceLineAmounts(amount: number, rate = 0, type: TaxType = 'exclusive') {
  const net = type === 'inclusive' ? amount / (1 + rate / 100) : amount;
  const tax = type === 'inclusive' ? amount - net : net * (rate / 100);
  return { net: Math.round(net * 100) / 100, tax: Math.round(tax * 100) / 100 };
}
