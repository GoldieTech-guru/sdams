import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { listDocuments } from '../../api/documents';
import UploadForm from '../../components/documents/UploadForm';
import Loadable from '../../components/Loadable';
import PageHeader from '../../components/PageHeader';
import StatusBadge from '../../components/StatusBadge';
import Alert from '../../components/ui/Alert';
import Card from '../../components/ui/Card';
import EmptyState from '../../components/ui/EmptyState';
import Pagination from '../../components/ui/Pagination';
import { useApiQuery } from '../../hooks/useApiQuery';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { formatBytes, formatDate } from '../../utils/format';
import { CATEGORY_LABELS } from '../../utils/labels';

const PAGE_SIZE = 10;

export default function DocumentsPage() {
  useDocumentTitle('My documents');
  const [page, setPage] = useState(1);
  const [justUploaded, setJustUploaded] = useState(false);

  const loader = useCallback(() => listDocuments({ page, pageSize: PAGE_SIZE }), [page]);
  const query = useApiQuery(loader);

  function handleUploaded() {
    setJustUploaded(true);
    setPage(1);
    query.reload();
  }

  return (
    <>
      <PageHeader
        title="My documents"
        description="Upload the documents your appointment needs. An officer will review each one."
      />

      <div className="grid gap-8 lg:grid-cols-3">
        <Card className="lg:col-span-1 lg:self-start">
          <h2 className="mb-5 text-xl font-semibold">Upload a document</h2>
          {justUploaded && (
            <Alert variant="success" className="mb-5">
              Uploaded. It is now waiting for review.
            </Alert>
          )}
          <UploadForm onUploaded={handleUploaded} />
        </Card>

        <div className="lg:col-span-2">
          <Loadable query={query}>
            {({ documents, meta }) =>
              documents.length === 0 ? (
                <EmptyState title="No documents yet">Use the form to upload your first one.</EmptyState>
              ) : (
                <>
                  <ul className="space-y-3">
                    {documents.map((d) => {
                      const needsAction = ['REJECTED', 'NEEDS_CORRECTION'].includes(d.status);
                      return (
                        <li key={d.id}>
                          <Link
                            to={`/app/documents/${d.id}`}
                            className="block rounded-lg border border-line bg-white p-4 hover:border-brand-300"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div>
                                <p className="font-medium text-ink">{CATEGORY_LABELS[d.category]}</p>
                                <p className="text-sm text-ink-soft">
                                  {d.originalName} · {formatBytes(d.sizeBytes)} · version {d.version}
                                </p>
                                <p className="text-sm text-ink-faint">Uploaded {formatDate(d.uploadedAt)}</p>
                              </div>
                              <StatusBadge status={d.status} />
                            </div>
                            {needsAction && (
                              <p className="mt-3 text-sm font-medium text-orange-800">
                                Action needed: open this document to read the feedback and upload a replacement.
                              </p>
                            )}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                  <Pagination meta={meta} onPage={setPage} />
                </>
              )
            }
          </Loadable>
        </div>
      </div>
    </>
  );
}