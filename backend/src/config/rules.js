// Business rules in one place. Change a number here and the whole API follows.
module.exports = {
  BOOKING_LEAD_MINUTES: 60,
  CHANGE_CUTOFF_HOURS: 12,
  MAX_ACTIVE_APPOINTMENTS: 3,
  ACTIVE_STATUSES: ['BOOKED', 'CONFIRMED'],
  DISPLAY_TIMEZONE: 'Africa/Lagos',

  // Documents
  MAX_UPLOAD_BYTES: 5 * 1024 * 1024,
  MAX_CURRENT_DOCUMENTS: 20,
};
