// Canonical period options shared by Dashboard and Posts.
// Add a new period here and it appears in every PeriodButtons instance.
export const PERIODS = [
  { key: '24h', hours: 24 },
  { key: '7d',  hours: 24 * 7 },
  { key: '30d', hours: 24 * 30 },
  { key: '90d', hours: 24 * 90 },
];

export const DEFAULT_PERIOD = '30d';

export function periodHours(key) {
  const found = PERIODS.find((p) => p.key === key);
  return found ? found.hours : 24 * 30; // fallback: 30d
}
