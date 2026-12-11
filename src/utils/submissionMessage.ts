// Employee writes can return an approval request in place of the saved record.
export function submissionMessage(response: unknown, completedMessage: string): string {
  if (!response || typeof response !== 'object' ||
      !('requiresApproval' in response) || response.requiresApproval !== true) {
    return completedMessage;
  }

  const data = 'data' in response ? response.data : undefined;
  if (data && typeof data === 'object' && 'approvalRequestId' in data &&
      typeof data.approvalRequestId === 'number') {
    return `Submitted for approval (request #${data.approvalRequestId}).`;
  }

  return 'Submitted for approval.';
}
