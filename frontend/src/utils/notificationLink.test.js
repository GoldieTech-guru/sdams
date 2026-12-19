import { describe, expect, it } from 'vitest';
import { notificationLink } from './notificationLink';

describe('notificationLink', () => {
  it('maps older short paths to real screens for each kind of user', () => {
    expect(notificationLink('/appointments', 'APPLICANT')).toBe('/app/appointments');
    expect(notificationLink('/appointments', 'ADMIN')).toBe('/review/appointments');
    expect(notificationLink('/review', 'VERIFICATION_OFFICER')).toBe('/review/queue');
  });

  it('keeps valid in-app paths and refuses anything else', () => {
    expect(notificationLink('/app/documents', 'APPLICANT')).toBe('/app/documents');
    expect(notificationLink('https://evil.example', 'APPLICANT')).toBeNull();
    expect(notificationLink('//evil.example', 'APPLICANT')).toBeNull();
    expect(notificationLink(null, 'APPLICANT')).toBeNull();
  });
});