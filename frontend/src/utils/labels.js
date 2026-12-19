export const CATEGORY_LABELS = {
  IDENTIFICATION: 'Identification document',
  ACADEMIC_CERTIFICATE: 'Academic certificate',
  PROOF_OF_ADDRESS: 'Proof of address',
  OTHER: 'Other document',
};

export const CATEGORY_OPTIONS = Object.entries(CATEGORY_LABELS).map(([value, label]) => ({ value, label }));

export const HISTORY_LABELS = {
  BOOKED: 'Booked',
  RESCHEDULED: 'Rescheduled',
  CANCELLED: 'Cancelled',
  STATUS_CHANGED: 'Status changed',
};