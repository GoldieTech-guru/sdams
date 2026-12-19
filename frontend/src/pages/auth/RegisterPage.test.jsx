import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import RegisterPage from './RegisterPage';
import { useAuth } from '../../hooks/useAuth';

vi.mock('../../hooks/useAuth');

const register = vi.fn();
const STRONG = 'Valid-Passw0rd!2026';

function renderPage() {
  return render(
    <MemoryRouter>
      <RegisterPage />
    </MemoryRouter>,
  );
}

async function fill(user, { password = STRONG, confirm = STRONG } = {}) {
  await user.type(screen.getByLabelText('Full name'), 'Test Person');
  await user.type(screen.getByLabelText('Email address'), 'test@example.com');
  await user.type(screen.getByLabelText('Password'), password);
  await user.type(screen.getByLabelText('Confirm password'), confirm);
  await user.click(screen.getByRole('button', { name: 'Create account' }));
}

beforeEach(() => {
  vi.clearAllMocks();
  useAuth.mockReturnValue({ register });
});

describe('RegisterPage', () => {
  it('rejects a weak password before contacting the server', async () => {
    const user = userEvent.setup();
    renderPage();

    await fill(user, { password: 'short', confirm: 'short' });

    expect(await screen.findByText('Use at least 12 characters.')).toBeInTheDocument();
    expect(register).not.toHaveBeenCalled();
  });

  it('catches mismatched passwords', async () => {
    const user = userEvent.setup();
    renderPage();

    await fill(user, { confirm: 'Different-Passw0rd!2026' });

    expect(await screen.findByText('Passwords do not match.')).toBeInTheDocument();
    expect(register).not.toHaveBeenCalled();
  });

  it('submits valid details', async () => {
    const user = userEvent.setup();
    register.mockResolvedValue({ role: 'APPLICANT' });
    renderPage();

    await fill(user);

    expect(register).toHaveBeenCalledWith({
      fullName: 'Test Person',
      email: 'test@example.com',
      password: STRONG,
      confirmPassword: STRONG,
    });
  });

  it('shows a server-side error next to the email field', async () => {
    const user = userEvent.setup();
    register.mockRejectedValue({
      response: {
        status: 400,
        data: {
          error: { code: 'VALIDATION_ERROR', message: 'Check the fields.', details: { email: ['Enter a valid email address.'] } },
        },
      },
    });
    renderPage();

    await fill(user);

    expect(await screen.findByText('Enter a valid email address.')).toBeInTheDocument();
  });
});