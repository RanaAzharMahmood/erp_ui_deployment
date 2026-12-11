import { describe, expect, it } from 'vitest';
import { submissionMessage } from './submissionMessage';

describe('submission confirmation', () => {
  const completed = 'Invoice created successfully!';

  it('shows the pending request identifier returned by the approval interceptor', () => {
    const accepted = { success: true, requiresApproval: true, data: { approvalRequestId: 14 } };
    expect(submissionMessage(accepted, completed)).toBe('Submitted for approval (request #14).');
  });

  it('shows the completion message when the API creates the document directly', () => {
    expect(submissionMessage({ success: true, data: { id: 14 } }, completed)).toBe(completed);
  });
});
