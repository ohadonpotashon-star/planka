// Issue types a driver can report when opening an appointment. `estimate` is a
// rough national average in ILS, used only to show the driver an order of
// magnitude before the garage sends a real quote.
export const ISSUES = [
  { id: 'routine', label: 'טיפול שגרתי', icon: 'wrench', estimate: 850 },
  { id: 'general', label: 'בדיקה כללית', icon: 'clipboard', estimate: 350 },
  { id: 'battery', label: 'מצבר', icon: 'battery', estimate: 700 },
  { id: 'flat', label: 'פנצר', icon: 'wheel', estimate: 120 },
  { id: 'brakes', label: 'החלפת בלמים', icon: 'gauge', estimate: 1200 },
  { id: 'electrical', label: 'חשמל', icon: 'spark', estimate: 450 },
  { id: 'ev-battery', label: 'סוללה', icon: 'battery', estimate: 1800 },
];

export function issueByLabel(label) {
  return ISSUES.find((issue) => issue.label === label) ?? null;
}
