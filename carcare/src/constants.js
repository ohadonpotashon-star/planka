// Issue types the driver can pick when booking. `estimate` is the average
// price in ILS the appointment screen shows before the garage quotes.
export const ISSUE_TYPES = [
  { id: 'routine', label: 'טיפול שגרתי', icon: 'wrench', estimate: 850 },
  { id: 'general', label: 'בדיקה כללית', icon: 'clipboard', estimate: 350 },
  { id: 'battery', label: 'מצבר', icon: 'battery', estimate: 700 },
  { id: 'flat', label: 'פנצר', icon: 'wheel', estimate: 120 },
  { id: 'brakes', label: 'החלפת בלמים', icon: 'gauge', estimate: 1200 },
  { id: 'electrical', label: 'חשמל', icon: 'spark', estimate: 450 },
  { id: 'ev-battery', label: 'סוללה', icon: 'battery', estimate: 1800 },
];

export const PAYMENT_METHODS = [
  { value: 'garage', label: 'תשלום במוסך' },
  { value: 'online', label: 'תשלום באפליקציה' },
];

export function issueFor(type) {
  return ISSUE_TYPES.find((issue) => issue.label === type) ?? ISSUE_TYPES[0];
}

export function paymentLabel(value) {
  return PAYMENT_METHODS.find((method) => method.value === value)?.label ?? PAYMENT_METHODS[0].label;
}
