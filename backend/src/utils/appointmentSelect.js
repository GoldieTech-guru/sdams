const slotSelect = {
  select: {
    id: true,
    startsAt: true,
    endsAt: true,
    appointmentType: { select: { id: true, title: true, durationMinutes: true } },
  },
};

// What an appointment looks like in API responses.
// Staff also see who the applicant is.
function appointmentSelect({ withApplicant = false } = {}) {
  return {
    id: true,
    status: true,
    notes: true,
    cancellationReason: true,
    cancelledAt: true,
    createdAt: true,
    updatedAt: true,
    slot: slotSelect,
    ...(withApplicant ? { applicant: { select: { id: true, fullName: true, email: true } } } : {}),
  };
}

module.exports = { appointmentSelect };
