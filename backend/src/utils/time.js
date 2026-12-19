const { DISPLAY_TIMEZONE } = require('../config/rules');

const formatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: DISPLAY_TIMEZONE,
  dateStyle: 'full',
  timeStyle: 'short',
});

const formatLagos = (date) => `${formatter.format(date)} (Lagos time)`;
const addMinutes = (date, minutes) => new Date(date.getTime() + minutes * 60 * 1000);

// Lagos is UTC+1 all year (no daylight saving), so UTC = Lagos time minus one hour.
function lagosToUtc(dateStr, timeStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = timeStr.split(':').map(Number);
  return new Date(Date.UTC(y, m - 1, d, hh - 1, mm));
}

module.exports = { formatLagos, addMinutes, lagosToUtc };
