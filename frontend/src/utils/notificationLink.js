// Older notifications store short paths such as "/appointments". Map them to real screens.
export function notificationLink(linkPath, role) {
  if (!linkPath) return null;
  const staff = role === 'ADMIN' || role === 'VERIFICATION_OFFICER';
  if (linkPath === '/appointments') return staff ? '/review/appointments' : '/app/appointments';
  if (linkPath === '/review') return '/review/queue';
  if (/^\/(app|review|admin)(\/|$)/.test(linkPath)) return linkPath;
  return null;
}