const dateFormatter = new Intl.DateTimeFormat('he-IL', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

const shortDateFormatter = new Intl.DateTimeFormat('he-IL', {
  day: 'numeric',
  month: 'short',
});

const currencyFormatter = new Intl.NumberFormat('he-IL', {
  style: 'currency',
  currency: 'ILS',
  maximumFractionDigits: 0,
});

const numberFormatter = new Intl.NumberFormat('he-IL');

export function toDate(value) {
  if (!value) return null;
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function daysUntil(value) {
  const date = toDate(value);
  if (!date) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((date - today) / 86400000);
}

export function expiryStatus(value) {
  const days = daysUntil(value);
  if (days === null) return null;
  if (days < 0) return { tone: 'danger', days, label: `פג תוקף לפני ${Math.abs(days)} ימים` };
  if (days === 0) return { tone: 'danger', days, label: 'פג היום' };
  if (days <= 30) return { tone: 'warn', days, label: `נותרו ${days} ימים` };
  return { tone: 'ok', days, label: `נותרו ${days} ימים` };
}

export function formatDate(value) {
  const date = toDate(value);
  return date ? dateFormatter.format(date) : '—';
}

export function formatShortDate(value) {
  const date = toDate(value);
  return date ? shortDateFormatter.format(date) : '—';
}

export function formatCurrency(value) {
  if (value === null || value === undefined || value === '') return '—';
  return currencyFormatter.format(Number(value));
}

export function formatKm(value) {
  if (value === null || value === undefined || value === '') return '—';
  return `${numberFormatter.format(Number(value))} ק״מ`;
}

const EARTH_RADIUS_M = 6371000;
const toRadians = (degrees) => (degrees * Math.PI) / 180;

export function metersBetween(from, to) {
  const dLat = toRadians(to.lat - from.lat);
  const dLng = toRadians(to.lng - from.lng);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(from.lat)) * Math.cos(toRadians(to.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(a));
}

export function todayIso() {
  const now = new Date();
  const pad = (number) => String(number).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
