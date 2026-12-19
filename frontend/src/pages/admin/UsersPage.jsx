import { useCallback, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { createUser, listUsers, setUserStatus } from '../../api/admin';
import { applyFieldErrors } from '../../api/errors';
import Loadable from '../../components/Loadable';
import PageHeader from '../../components/PageHeader';
import Alert from '../../components/ui/Alert';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import Modal from '../../components/ui/Modal';
import Pagination from '../../components/ui/Pagination';
import PasswordField from '../../components/ui/PasswordField';
import Select from '../../components/ui/Select';
import { Table, Td, Th, Thead, Tr } from '../../components/ui/Table';
import TextField from '../../components/ui/TextField';
import { useApiQuery } from '../../hooks/useApiQuery';
import { useAsyncAction } from '../../hooks/useAsyncAction';
import { useAuth } from '../../hooks/useAuth';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { createStaffSchema } from '../../validation/auth';
import { formatDate } from '../../utils/format';
import { ROLE_LABEL } from '../../utils/roles';

const PAGE_SIZE = 15;
const ROLE_OPTIONS = Object.entries(ROLE_LABEL).map(([value, label]) => ({ value, label }));
const STAFF_ROLE_OPTIONS = ROLE_OPTIONS.filter((r) => r.value !== 'APPLICANT');
const ACTIVE_OPTIONS = [
  { value: 'true', label: 'Active' },
  { value: 'false', label: 'Deactivated' },
];

function CreateStaffForm({ onCancel, onDone }) {
  const action = useAsyncAction();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(createStaffSchema),
    mode: 'onTouched',
    defaultValues: { fullName: '', email: '', password: '', role: 'VERIFICATION_OFFICER' },
  });

  async function onSubmit(values) {
    const outcome = await action.run(() => createUser(values));
    if (outcome.ok) onDone(outcome.result);
    else applyFieldErrors(outcome.error, setError, ['fullName', 'email', 'password', 'role']);
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      {action.error && <Alert variant="error">{action.error.message}</Alert>}
      <TextField label="Full name" error={errors.fullName?.message} {...register('fullName')} />
      <TextField label="Email address" type="email" error={errors.email?.message} {...register('email')} />
      <Select label="Role" options={STAFF_ROLE_OPTIONS} error={errors.role?.message} {...register('role')} />
      <PasswordField
        label="Temporary password"
        autoComplete="new-password"
        hint="At least 12 characters with upper case, lower case, and a number. Share it securely. There is no password reset in this demo."
        error={errors.password?.message}
        {...register('password')}
      />
      <div className="flex justify-end gap-3 pt-2">
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loading={action.loading}>
          Create account
        </Button>
      </div>
    </form>
  );
}

export default function UsersPage() {
  useDocumentTitle('Users');
  const { user: me } = useAuth();
  const [role, setRole] = useState('');
  const [isActive, setIsActive] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const toggle = useAsyncAction();
  const q = useDebouncedValue(search.trim());

  const loader = useCallback(
    () => listUsers({ role: role || undefined, isActive: isActive || undefined, q: q || undefined, page, pageSize: PAGE_SIZE }),
    [role, isActive, q, page],
  );
  const query = useApiQuery(loader);

  async function toggleActive(user) {
    setBusyId(user.id);
    const outcome = await toggle.run(() => setUserStatus(user.id, !user.isActive));
    setBusyId(null);
    if (outcome.ok) query.reload();
  }

  const resetPage = (setter) => (event) => {
    setter(event.target.value);
    setPage(1);
  };

  return (
    <>
      <PageHeader
        title="Users"
        description="Applicants register themselves. Staff accounts are created here."
        actions={<Button onClick={() => { setCreated(null); setCreating(true); }}>Create staff account</Button>}
      />

      {created && (
        <Alert variant="success" title="Account created" className="mb-5">
          {created.fullName} ({created.email}) can now sign in with the temporary password you set.
        </Alert>
      )}
      {toggle.error && (
        <Alert variant="error" className="mb-5">
          {toggle.error.message}
        </Alert>
      )}

      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <TextField
          label="Search name or email"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
        />
        <Select label="Role" placeholder="All roles" options={ROLE_OPTIONS} value={role} onChange={resetPage(setRole)} />
        <Select label="Status" placeholder="Any status" options={ACTIVE_OPTIONS} value={isActive} onChange={resetPage(setIsActive)} />
      </div>

      <Loadable query={query}>
        {({ users, meta }) =>
          users.length === 0 ? (
            <EmptyState title="No users match those filters" />
          ) : (
            <>
              <Table caption="Users">
                <Thead>
                  <tr>
                    <Th>Name</Th>
                    <Th>Role</Th>
                    <Th>Last sign-in</Th>
                    <Th>Status</Th>
                    <Th>
                      <span className="sr-only">Actions</span>
                    </Th>
                  </tr>
                </Thead>
                <tbody>
                  {users.map((u) => (
                    <Tr key={u.id}>
                      <Td>
                        <p className="font-medium text-ink">{u.fullName}</p>
                        <p className="text-ink-faint">{u.email}</p>
                      </Td>
                      <Td>{ROLE_LABEL[u.role]}</Td>
                      <Td>{u.lastLoginAt ? formatDate(u.lastLoginAt) : 'Never'}</Td>
                      <Td>{u.isActive ? 'Active' : 'Deactivated'}</Td>
                      <Td>
                        {u.id !== me.id && (
                          <Button size="sm" variant="secondary" loading={busyId === u.id} onClick={() => toggleActive(u)}>
                            {u.isActive ? 'Deactivate' : 'Reactivate'}
                          </Button>
                        )}
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
              <Pagination meta={meta} onPage={setPage} />
            </>
          )
        }
      </Loadable>

      <Modal open={creating} onClose={() => setCreating(false)} title="Create staff account">
        <CreateStaffForm
          onCancel={() => setCreating(false)}
          onDone={(user) => {
            setCreating(false);
            setCreated(user);
            setPage(1);
            query.reload();
          }}
        />
      </Modal>
    </>
  );
}