export const ROLE_HOME = {
  APPLICANT: '/app',
  VERIFICATION_OFFICER: '/review',
  ADMIN: '/admin',
};

export const ROLE_LABEL = {
  APPLICANT: 'Applicant',
  VERIFICATION_OFFICER: 'Verification officer',
  ADMIN: 'Administrator',
};

export const homeFor = (role) => ROLE_HOME[role] || '/';
export const isStaffRole = (role) => role === 'ADMIN' || role === 'VERIFICATION_OFFICER';