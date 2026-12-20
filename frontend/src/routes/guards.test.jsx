import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import RequireAuth from './RequireAuth';
import GuestRoute from './GuestRoute';
import { useAuth } from '../hooks/useAuth';

vi.mock('../hooks/useAuth');

const applicant = { status: 'authenticated', user: { role: 'APPLICANT', fullName: 'Ada Applicant' } };
const justSignedIn = { ...applicant, justSignedIn: true };
const admin = { status: 'authenticated', user: { role: 'ADMIN', fullName: 'Ada Admin' } };

function renderRequireAuth(auth) {
  useAuth.mockReturnValue(auth);
  return render(
    <MemoryRouter initialEntries={['/admin']}>
      <Routes>
        <Route path="/login" element={<p>Login screen</p>} />
        <Route element={<RequireAuth roles={['ADMIN']} />}>
          <Route path="/admin" element={<p>Admin area</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

function renderGuest(auth, entry) {
  useAuth.mockReturnValue(auth);
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route element={<GuestRoute />}>
          <Route path="/login" element={<p>Login screen</p>} />
        </Route>
        <Route path="/app" element={<p>Applicant home</p>} />
        <Route path="/app/documents" element={<p>Applicant documents</p>} />
        <Route path="/admin" element={<p>Admin home</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('RequireAuth', () => {
  it('shows a loading indicator while the session is being checked', () => {
    renderRequireAuth({ status: 'loading', user: null });
    expect(screen.getByRole('status')).toBeInTheDocument();
  });

  it('sends signed-out visitors to the sign-in page', () => {
    renderRequireAuth({ status: 'anonymous', user: null });
    expect(screen.getByText('Login screen')).toBeInTheDocument();
  });

  it('shows an access-denied page to the wrong role', () => {
    renderRequireAuth(applicant);
    expect(screen.getByRole('heading', { name: /don't have access/i })).toBeInTheDocument();
    expect(screen.queryByText('Admin area')).not.toBeInTheDocument();
  });

  it('lets the right role in', () => {
    renderRequireAuth(admin);
    expect(screen.getByText('Admin area')).toBeInTheDocument();
  });
});

describe('GuestRoute', () => {
  it('shows the sign-in page to signed-out visitors', () => {
    renderGuest({ status: 'anonymous', user: null }, '/login');
    expect(screen.getByText('Login screen')).toBeInTheDocument();
  });

  it('forwards someone who has just submitted the form to their own home', () => {
    renderGuest(justSignedIn, '/login');
    expect(screen.getByText('Applicant home')).toBeInTheDocument();
  });

  it('tells anyone else who is already signed in, instead of redirecting silently', () => {
    renderGuest(applicant, '/login');

    expect(screen.getByRole('heading', { name: /already signed in/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Continue to your dashboard' })).toHaveAttribute('href', '/app');
    expect(screen.getByRole('button', { name: /sign out and use a different account/i })).toBeInTheDocument();
    expect(screen.queryByText('Login screen')).not.toBeInTheDocument();
    expect(screen.queryByText('Applicant home')).not.toBeInTheDocument();
  });

  it('returns people to where they were headed, if it is inside their area', () => {
    useAuth.mockReturnValue(justSignedIn);
    render(
      <MemoryRouter initialEntries={[{ pathname: '/login', state: { from: { pathname: '/app/documents' } } }]}>
        <Routes>
          <Route element={<GuestRoute />}>
            <Route path="/login" element={<p>Login screen</p>} />
          </Route>
          <Route path="/app/documents" element={<p>Applicant documents</p>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText('Applicant documents')).toBeInTheDocument();
  });

  it("ignores a saved destination outside the user's own area", () => {
    useAuth.mockReturnValue(justSignedIn);
    render(
      <MemoryRouter initialEntries={[{ pathname: '/login', state: { from: { pathname: '/admin' } } }]}>
        <Routes>
          <Route element={<GuestRoute />}>
            <Route path="/login" element={<p>Login screen</p>} />
          </Route>
          <Route path="/app" element={<p>Applicant home</p>} />
          <Route path="/admin" element={<p>Admin home</p>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText('Applicant home')).toBeInTheDocument();
  });
});