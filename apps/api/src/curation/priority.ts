export type Reason =
  'unavailable' | 'unsafe' | 'contradiction' | 'weak' | 'new' | 'preventive';
export function priority(reason: Reason, exam: boolean, popular: boolean) {
  if (reason === 'unavailable' && exam) return 0;
  if (reason === 'unsafe' || reason === 'contradiction') return 1;
  if (popular && reason !== 'preventive') return 2;
  if (reason === 'weak' || reason === 'unavailable') return 3;
  return reason === 'new' ? 4 : 5;
}
