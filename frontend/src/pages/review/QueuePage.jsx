import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { claimDocument, getQueue } from '../../api/reviews';
import Loadable from '../../components/Loadable';
import PageHeader from '../../components/PageHeader';
import Alert from '../../components/ui/Alert';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import Pagination from '../../components/ui/Pagination';
import Select from '../../components/ui/Select';
import { Table, Td, Th, Thead, Tr } from '../../components/ui/Table';
import { useApiQuery } from '../../hooks/useApiQuery';
import { useAsyncAction } from '../../hooks/useAsyncAction';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { formatDateTime } from '../../utils/format';
import { CATEGORY_LABELS, CATEGORY_OPTIONS } from '../../utils/labels';

const PAGE_SIZE = 10;
const ASSIGNMENT_OPTIONS = [
  { value: 'all', label: 'All pending documents' },
  { value: 'me', label: 'Assigned to me' },
  { value: 'unassigned', label: 'Unassigned' },
];

export default function QueuePage() {
  useDocumentTitle('Review queue');
  const [assigned, setAssigned] = useState('all');
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState(null);
  const claim = useAsyncAction();

  const loader = useCallback(
    () => getQueue({ assigned, category: category || undefined, page, pageSize: PAGE_SIZE }),
    [assigned, category, page],
  );
  const query = useApiQuery(loader);

  async function handleClaim(id) {
    setBusyId(id);
    const outcome = await claim.run(() => claimDocument(id));
    setBusyId(null);
    query.reload();
    return outcome;
  }

  return (
    <>
      <PageHeader title="Review queue" description="Pending documents, oldest first." />

      <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:max-w-2xl">
        <Select
          label="Show"
          options={ASSIGNMENT_OPTIONS}
          value={assigned}
          onChange={(event) => {
            setAssigned(event.target.value);
            setPage(1);
          }}
        />
        <Select
          label="Document type"
          placeholder="All types"
          options={CATEGORY_OPTIONS}
          value={category}
          onChange={(event) => {
            setCategory(event.target.value);
            setPage(1);
          }}
        />
      </div>

      {claim.error && (
        <Alert variant="error" className="mb-4">
          {claim.error.message}
        </Alert>
      )}

      <Loadable query={query}>
        {({ documents, meta }) =>
          documents.length === 0 ? (
            <EmptyState title="Nothing waiting for review">Pending documents will appear here.</EmptyState>
          ) : (
            <>
              <Table caption="Documents waiting for review">
                <Thead>
                  <tr>
                    <Th>Applicant</Th>
                    <Th>Document</Th>
                    <Th>Uploaded</Th>
                    <Th>Reviewer</Th>
                    <Th>
                      <span className="sr-only">Actions</span>
                    </Th>
                  </tr>
                </Thead>
                <tbody>
                  {documents.map((d) => (
                    <Tr key={d.id}>
                      <Td>
                        <p className="font-medium text-ink">{d.applicant.fullName}</p>
                        <p className="text-ink-faint">{d.applicant.email}</p>
                      </Td>
                      <Td>
                        {CATEGORY_LABELS[d.category]}
                        {d.version > 1 && <span className="ml-1 text-ink-faint">(version {d.version})</span>}
                      </Td>
                      <Td>{formatDateTime(d.uploadedAt)}</Td>
                      <Td>{d.assignedOfficer ? d.assignedOfficer.fullName : <span className="text-ink-faint">Unassigned</span>}</Td>
                      <Td>
                        <div className="flex gap-2">
                          {!d.assignedOfficer && (
                            <Button size="sm" variant="secondary" loading={busyId === d.id} onClick={() => handleClaim(d.id)}>
                              Claim
                            </Button>
                          )}
                          <Link
                            to={`/review/documents/${d.id}`}
                            className="inline-flex h-8 items-center rounded-md bg-brand-800 px-3 text-sm font-medium text-white hover:bg-brand-900"
                          >
                            Review
                          </Link>
                        </div>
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