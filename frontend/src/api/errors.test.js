import { describe, expect, it } from 'vitest';
import { applyFieldErrors, parseApiError } from './errors';

describe('parseApiError', () => {
  it('reads the API error shape', () => {
    const error = {
      response: {
        status: 409,
        data: { error: { code: 'EMAIL_TAKEN', message: 'Already used.', details: { email: ['Taken.'] } } },
      },
    };

    expect(parseApiError(error)).toEqual({
      status: 409,
      code: 'EMAIL_TAKEN',
      message: 'Already used.',
      details: { email: ['Taken.'] },
    });
  });

  it('describes a network failure', () => {
    const parsed = parseApiError({ request: {} });
    expect(parsed.code).toBe('NETWORK_ERROR');
    expect(parsed.message).toMatch(/could not reach the server/i);
  });

  it('falls back for anything else', () => {
    expect(parseApiError(new Error('boom')).code).toBe('UNKNOWN');
  });
});

describe('applyFieldErrors', () => {
  it('shows errors only for known fields and reports whether it did', () => {
    const calls = [];
    const setError = (field, error) => calls.push([field, error.message]);
    const parsed = { details: { email: ['Taken.'], somethingElse: ['Ignored.'] } };

    expect(applyFieldErrors(parsed, setError, ['email', 'password'])).toBe(true);
    expect(calls).toEqual([['email', 'Taken.']]);
    expect(applyFieldErrors({}, setError, ['email'])).toBe(false);
  });
});