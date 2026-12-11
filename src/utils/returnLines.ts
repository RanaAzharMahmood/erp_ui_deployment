import type { LineItem } from '../types/invoice.types';

export interface ReturnFormLine extends LineItem {
  taxId?: number;
  taxAmount?: number;
  description?: string;
}

interface StoredLine {
  id?: number;
  itemId?: number;
  description?: string;
  quantity: number;
  unitPrice: number;
  taxId?: number;
  taxAmount: number;
  lineTotal: number;
}

export const roundMoney = (value: number) => Math.round(value * 100) / 100;

export function toReturnFormLines(lines: StoredLine[], source: 'invoice' | 'return'): ReturnFormLine[] {
  return lines.map((line, index) => ({
    id: String(line.id ?? index), itemId: line.itemId ? String(line.itemId) : '',
    quantity: Number(line.quantity), rate: Number(line.unitPrice), description: line.description,
    taxId: line.taxId ?? undefined, taxAmount: Number(line.taxAmount),
    amount: source === 'invoice' ? Number(line.lineTotal) : roundMoney(line.lineTotal - line.taxAmount),
  }));
}

export function isFullInvoiceReturn(saved: StoredLine[], invoice: StoredLine[]) {
  const keys = (lines: StoredLine[]) => lines.map(line => [line.itemId, line.quantity, line.unitPrice].join('/')).sort();
  const original = keys(invoice);
  return saved.length === invoice.length && keys(saved).every((key, index) => key === original[index]);
}

// The invoice tax catalogue may have changed since the return. Render the
// amounts on the actual document, including the separate header discount.
export function returnPdfAmounts(document: {
  subtotal: number; taxAmount: number; totalAmount: number;
  lines?: Array<StoredLine & { itemName?: string }>;
}) {
  const lines = (document.lines || []).map(line => {
    const net = roundMoney(line.lineTotal - line.taxAmount);
    return {
      quantity: line.quantity, unitPrice: line.unitPrice, description: line.description || line.itemName || '',
      taxRatePercent: net > 0 ? roundMoney(100 * line.taxAmount / net) : 0,
      amounts: { net, tax: line.taxAmount },
    };
  });
  const { subtotal, taxAmount, totalAmount } = document;
  return { lines, returnTotals: { subtotal, taxAmount, totalAmount } };
}
