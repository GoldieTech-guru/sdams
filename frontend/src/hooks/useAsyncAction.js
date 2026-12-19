import { useCallback, useState } from 'react';
import { parseApiError } from '../api/errors';

// Runs a request on demand (a button click) and tracks loading and error state.
// run() never throws. It returns { ok: true, result } or { ok: false, error }.
export function useAsyncAction() {
  const [state, setState] = useState({ loading: false, error: null });

  const run = useCallback(async (fn) => {
    setState({ loading: true, error: null });
    try {
      const result = await fn();
      setState({ loading: false, error: null });
      return { ok: true, result };
    } catch (err) {
      const error = parseApiError(err);
      setState({ loading: false, error });
      return { ok: false, error };
    }
  }, []);

  const reset = useCallback(() => setState({ loading: false, error: null }), []);

  return { ...state, run, reset };
}