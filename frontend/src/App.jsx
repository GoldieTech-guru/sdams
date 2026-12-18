import { useEffect, useState } from 'react';
import { ShieldCheck, AlertTriangle, Loader2 } from 'lucide-react';
import { getHealth } from './api/health';

export default function App() {
  const [state, setState] = useState({ status: 'loading', data: null, error: null });

  useEffect(() => {
    let cancelled = false;
    getHealth()
      .then((data) => {
        if (!cancelled) setState({ status: 'ok', data, error: null });
      })
      .catch(() => {
        if (!cancelled)
          setState({ status: 'error', data: null, error: 'Cannot reach the API. Is the backend running?' });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <section className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mb-4 flex items-center gap-3">
          <ShieldCheck className="h-8 w-8 text-blue-900" aria-hidden="true" />
          <h1 className="text-xl font-semibold text-blue-950">SDAMS</h1>
        </div>
        <p className="mb-6 text-sm text-slate-600">
          Secure Document and Appointment Management System. Independent portfolio project using
          fictional data.
        </p>

        {state.status === 'loading' && (
          <p className="flex items-center gap-2 text-slate-600" role="status">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Checking API...
          </p>
        )}

        {state.status === 'ok' && (
          <p className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-800" role="status">
            API status: <strong>{state.data.status}</strong> ({state.data.service})
          </p>
        )}

        {state.status === 'error' && (
          <p
            className="flex items-center gap-2 rounded-md bg-red-50 p-3 text-sm text-red-800"
            role="alert"
          >
            <AlertTriangle className="h-4 w-4" aria-hidden="true" /> {state.error}
          </p>
        )}
      </section>
    </main>
  );
}