import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AccountPage from './AccountPage';
import { changePassword } from '../api/auth';
import { useAuth } from '../hooks/useAuth';

vi.mock('../hooks/useAuth');
vi.mock('../api/auth', () => ({ changePassword: vi.fn() }));

const OLD = 'Old-Passw0rd!2026';
const NEW = 'New-Passw0rd!2027';

async function fill(user, { current = OLD, next = NEW, confirm = NEW } = {}) {
  await user.type(screen.getByLabelText('Current password', { exact: true }), current);
  await user.type(screen.getByLabelText('New password', { exact: true }), next);
  await user.type(screen.getByLabelText('Confirm new password', { exact: true }), confirm);
  await user.click(screen.getByRole('button', { name: 'Change password' }));
}

beforeEach(() => {
  vi.clearAllMocks();
  useAuth.mockReturnValue({
    user: { fullName: 'Ada Eze', email: 'ada@example.com', role: 'APPLICANT' },
  });
});

describe('AccountPage', () => {
  it('shows the signed-in user\'s details', () => {
    render(<AccountPage />);
    expect(screen.getByText('Ada Eze')).toBeInTheDocument();
    expect(screen.getByText('ada@example.com')).toBeInTheDocument();
    expect(screen.getByText('Applicant')).toBeInTheDocument();
  });

  it('checks the new password before contacting the server', async () => {
    const user = userEvent.setup();
    render(<AccountPage />);

    await fill(user, { next: 'short', confirm: 'short' });

    expect(await screen.findByText('Use at least 12 characters.')).toBeInTheDocument();
    expect(changePassword).not.toHaveBeenCalled();
  });

  it('catches mismatched and unchanged passwords', async () => {
    const user = userEvent.setup();
    render(<AccountPage />);

    await fill(user, { confirm: 'Different-Passw0rd!2027' });
    expect(await screen.findByText('Passwords do not match.')).toBeInTheDocument();
    expect(changePassword).not.toHaveBeenCalled();
  });

  it('changes the password and confirms it', async () => {
    const user = userEvent.setup();
    changePassword.mockResolvedValue();
    render(<AccountPage />);

    await fill(user);

    expect(await screen.findByText('Password changed')).toBeInTheDocument();
    expect(changePassword).toHaveBeenCalledWith({ currentPassword: OLD, newPassword: NEW });
  });

  it('shows a wrong current password next to that field', async () => {
    const user = userEvent.setup();
    changePassword.mockRejectedValue({
      response: {
        status: 400,
        data: { error: { code: 'INVALID_CURRENT_PASSWORD', message: 'Your current password is not correct.' } },
      },
    });
    render(<AccountPage />);

    await fill(user);

    expect(await screen.findByText('Your current password is not correct.')).toBeInTheDocument();
    expect(screen.queryByText('Password changed')).not.toBeInTheDocument();
  });
});