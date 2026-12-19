// Turns any request failure into one predictable shape.
export function parseApiError(error) {
  const apiError = error?.response?.data?.error;
  if (apiError) {
    return {
      status: error.response.status,
      code: apiError.code,
      message: apiError.message,
      details: apiError.details,
    };
  }
  if (error?.request) {
    return {
      status: 0,
      code: 'NETWORK_ERROR',
      message: 'We could not reach the server. Check your connection and try again.',
    };
  }
  return { status: 0, code: 'UNKNOWN', message: 'Something went wrong. Please try again.' };
}

// Shows server-side field errors next to the matching form fields.
// Returns true if at least one field error was shown.
export function applyFieldErrors(parsedError, setError, fields) {
  if (!parsedError.details) return false;
  let applied = false;
  for (const [field, messages] of Object.entries(parsedError.details)) {
    if (fields.includes(field)) {
      setError(field, { type: 'server', message: messages[0] });
      applied = true;
    }
  }
  return applied;
}