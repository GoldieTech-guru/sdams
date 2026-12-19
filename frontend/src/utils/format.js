// The server stores UTC. People see Lagos time (UTC+1, no daylight saving).
const TZ = 'Africa/Lagos';
const base = { timeZone: TZ };

const dateTimeFormat = new Intl.DateTimeFormat('en-GB', {
  ...base, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
const dateFormat = new Intl.DateTimeFormat('en-GB', {
  ...base, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
});
const timeFormat = new Intl.DateTimeFormat('en-GB', {
  ...base, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
const keyFormat = new Intl.DateTimeFormat('en-CA', {
  ...base, year: 'numeric', month: '2-digit', day: '2-digit',
});
const dayLabelFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short',
});

export const formatDateTime = (iso) => `${dateTimeFormat.format(new Date(iso))} (Lagos)`;
export const formatDate = (iso) => dateFormat.format(new Date(iso));
export const formatTime = (iso) => timeFormat.format(new Date(iso));

// "2026-12-28": the calendar date of an instant, as seen in Lagos.
export const lagosDateKey = (iso) => keyFormat.format(new Date(iso));

// A "YYYY-MM-DD" key as a short label such as "Mon 28 Dec".
export const formatDayLabel = (key) => dayLabelFormat.format(new Date(`${key}T12:00:00Z`));

export const todayKey = () => lagosDateKey(new Date().toISOString());

export const addDays = (key, days) =>
  new Date(Date.parse(`${key}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);

// A Lagos date and time (from form inputs) as an ISO instant for the API.
export const lagosToIso = (dateKey, time) => new Date(`${dateKey}T${time}:00+01:00`).toISOString();

export function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}