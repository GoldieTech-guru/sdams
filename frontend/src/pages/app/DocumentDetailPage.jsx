import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { downloadDocument, getDocument } from '../../api/documents';
import UploadForm from '../../components/documents/UploadForm';
import Loadable from '../../components/Loadable';
import PageHeader from '../../components/PageHeader';
import StatusBadge from '../../components/StatusBadge';
import Timeline from '../../components/Timeline';
import Alert from '../../components/ui/Alert';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import { useApiQuery } from '../../hooks/useApiQuery';
import { useAsyncAction } from '../../hooks/useAsyncAction';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { formatBytes, formatDateTime } from '../../utils/format';
import { CATEGORY_LABELS } from '../../utils/labels';
import { ROLE_LABEL } from '../../utils/roles';

const STATUS_TEXT = {
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  NEEDS_CORRECTION: 'Correction requested',
  PENDING: 'Pending review',
};

function Details({ document, reload }) {
  const download = useAsyncAction();
  const [replaced, setReplaced] = useState(false);
  const latest = document.reviews.length > 0 ? document.reviews[document.reviews.length - 1] : null;
  const needsReplacement = document.isCurrent && ['REJECTED', 'NEEDS_CORRECTION'].includes(document.status);

  const reviews = document.reviews.map((r) => ({
    id: r.id,
    title: STATUS_TEXT[r.newStatus] || r.newStatus,
    detail: r.note,
    meta: `${formatDateTime(r.createdAt)}${r.reviewerRole ? ` · ${ROLE_LABEL[r.reviewerRole]}` : ''}`,
  }));

  return (
    <>
      <PageHeader
        title={CATEGORY_LABELS[document.category]}
        description={`${document.originalName} · ${formatBytes(document.sizeBytes)} · version ${document.version}`}
        actions={<StatusBadge status={document.status} />}
      />

      {replaced && (
        <Alert variant="success" title="Replacement uploaded" className="mb-6">
          <Link to="/app/documents" className="font-medium underline underline-offset-4">
            Back to your documents
          </Link>{' '}
          to follow its review.
        </Alert>
      )}

      {needsReplacement && latest?.note && (
        <Alert variant="error" title="The reviewer asks you to fix this" className="mb-6">
          {latest.note}
        </Alert>
      )}

      {!document.isCurrent && (
        <Alert variant="info" className="mb-6">
          This version has been replaced.{' '}
          {document.replacedBy && (
            <Link to={`/app/documents/${document.replacedBy.id}`} className="font-medium underline underline-offset-4">
              See the newer version
            </Link>
          )}
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <h2 className="text-xl font-semibold">File</h2>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-sm text-ink-soft">Uploaded</dt>
                <dd className="font-medium">{formatDateTime(document.uploadedAt)}</dd>
              </div>
              <div>
                <dt className="text-sm text-ink-soft">Version</dt>
                <dd className="font-medium">
                  {document.version}
                  {document.replaces && (
                    <>
                      {' · '}
                      <Link to={`/app/documents/${document.replaces.id}`} className="text-brand-800 underline underline-offset-4">
                        previous version
                      </Link>
                    </>
                  )}
                </dd>
              </div>
            </dl>
            {download.error && (
              <Alert variant="error" className="mt-4">
                {download.error.message}
              </Alert>
            )}
            <Button
              variant="secondary"
              className="mt-5"
              loading={download.loading}
              onClick={() => download.run(() => downloadDocument(document.id))}
            >
              Download
            </Button>
          </Card>

          {needsReplacement && (
            <Card>
              <h2 className="mb-5 text-xl font-semibold">Upload a replacement</h2>
              <UploadForm
                replaces={document}
                onUploaded={() => {
                  setReplaced(true);
                  reload();
                }}
              />
            </Card>
          )}
        </div>

        <Card>
          <h2 className="mb-5 text-xl font-semibold">Review history</h2>
          {reviews.length === 0 ? (
            <p className="text-ink-soft">Nobody has reviewed this document yet.</p>
          ) : (
            <Timeline items={reviews} />
          )}
        </Card>
      </div>
    </>
  );
}

export default function DocumentDetailPage() {
  useDocumentTitle('Document');
  const { id } = useParams();
  const loader = useCallback(() => getDocument(id), [id]);
  const query = useApiQuery(loader);

  return (
    <>
      <Link to="/app/documents" className="mb-4 inline-block text-sm font-medium text-brand-800 underline underline-offset-4">
        ← All documents
      </Link>
      <Loadable query={query}>{(document) => <Details document={document} reload={query.reload} />}</Loadable>
    </>
  );
}