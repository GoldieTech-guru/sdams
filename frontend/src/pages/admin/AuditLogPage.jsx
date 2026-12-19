import { useCallback, useState } from 'react';
import { listAuditActions, listAuditLogs } from '../../api/admin';
import Loadable from '../../components/Loadable';
import PageHeader from '../../components/PageHeader';
import EmptyState from '../../components/ui/EmptyState';
import Pagination from '../../components/ui/Pagination';
import Select from '../../components/ui/Select';
import { Table, Td, Th, Thead, Tr } from '../../components/ui/Table';
import TextField from '../../components/ui/TextField';
import { useApiQuery } from '../../hooks/useApiQuery';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { formatDateTime } from '../../utils/format';
import { ROLE_LABEL } from '../../utils/roles';

const PAGE_SIZE = 25;
const loadActions = () => listAuditActions();

export default function AuditLogPage() {
  useDocumentTitle('Audit log');
  const actions = useApiQuery(loadActions);
  const [action, setAction] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);

  const loader = useCallback(
    () => listAuditLogs({ action: action || undefined, from: from || undefined, to: to || undefined, page, pageSize: PAGE_SIZE }),
    [action, from, to, page],
  );
  const query = useApiQuery(loader);

  const change = (setter) => (event) => {
    setter(event.target.value);
    setPage(1);
  };

  return (
    <>
      <PageHeader
        title="Audit log"
        description="A permanent record of security-relevant actions. Entries cannot be edited or deleted."
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <Select
          label="Action"
          placeholder="All actions"
          options={(actions.data || []).map((a) => ({ value: a, label: a }))}
          value={action}
          onChange={change(setAction)}
        />
        <TextField label="From" type="date" value={from} onChange={change(setFrom)} />
        <TextField label="To" type="date" value={to} onChange={change(setTo)} />
      </div>

      <Loadable query={query}>
        {({ logs, meta }) =>
          logs.length === 0 ? (
            <EmptyState title="No entries match those filters" />
          ) : (
            <>
              <Table caption="Audit log entries">
                <Thead>
                  <tr>
                    <Th>When</Th>
                    <Th>Who</Th>
                    <Th>Action</Th>
                    <Th>Target</Th>
                    <Th>IP</Th>
                    <Th>Details</Th>
                  </tr>
                </Thead>
                <tbody>
                  {logs.map((log) => (
                    <Tr key={log.id}>
                      <Td className="whitespace-nowrap">{formatDateTime(log.createdAt)}</Td>
                      <Td>
                        {log.actor ? (
                          <>
                            <p className="font-medium text-ink">{log.actor.fullName}</p>
                            <p className="text-ink-faint">{ROLE_LABEL[log.actor.role]}</p>
                          </>
                        ) : (
                          <span className="text-ink-faint">System or not signed in</span>
                        )}
                      </Td>
                      <Td className="font-mono text-xs">{log.action}</Td>
                      <Td>
                        {log.targetType ? `${log.targetType}${log.targetId ? ` ${log.targetId.slice(0, 8)}` : ''}` : '—'}
                      </Td>
                      <Td className="whitespace-nowrap">{log.ipAddress || '—'}</Td>
                      <Td>
                        {log.metadata ? (
                          <details>
                            <summary className="cursor-pointer text-brand-800">View</summary>
                            <pre className="mt-2 max-w-xs overflow-x-auto rounded bg-brand-50 p-2 text-xs">
                              {JSON.stringify(log.metadata, null, 2)}
                            </pre>
                          </details>
                        ) : (
                          '—'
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
    </>
  );
}