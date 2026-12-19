// Navigation per role.
const STAFF_COMMON = [
  { to: '/review/queue', label: 'Review queue' },
  { to: '/review/appointments', label: 'Appointments' },
];

export const NAV_ITEMS = {
  APPLICANT: [
    { to: '/app', label: 'Dashboard', end: true },
    { to: '/app/appointments', label: 'Appointments' },
    { to: '/app/documents', label: 'Documents' },
    { to: '/app/account', label: 'Account' },
  ],
  VERIFICATION_OFFICER: [
    { to: '/review', label: 'Dashboard', end: true },
    ...STAFF_COMMON,
    { to: '/review/account', label: 'Account' },
  ],
  ADMIN: [
    { to: '/admin', label: 'Dashboard', end: true },
    ...STAFF_COMMON,
    { to: '/admin/users', label: 'Users' },
    { to: '/admin/types', label: 'Types' },
    { to: '/admin/slots', label: 'Slots' },
    { to: '/admin/audit', label: 'Audit log' },
    { to: '/admin/reports', label: 'Reports' },
    { to: '/admin/account', label: 'Account' },
  ],
};