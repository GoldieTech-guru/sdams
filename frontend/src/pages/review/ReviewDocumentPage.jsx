import { useCallback, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';import { Link, useParams } from 'react-router-dom';
import { listUsers } from '../../api/admin';
import { downloadDocument, getDocument } from '../../api/documents';
import { assignDocument, claimDocument, decideDocument, releaseDocument } from '../../api/reviews';
import Loadable from '../../components/Loadable';
import PageHeader from '../../components/PageHeader';
import StatusBadge from '../../components/StatusBadge';
import Timeline from '../../components/Timeline';
import Alert from '../../components/ui/Alert';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import Modal from '../../components/ui/Modal';
import Select from '../../components/ui/Select';
import Textarea from '../../components/ui/Textarea';
import { useApiQuery } from '../../hooks/useApiQuery';
import { useAsyncAction } from '../../hooks/useAsyncAction';
import { useAuth } from '../../hooks/useAuth';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { formatBytes, formatDateTime } from '../../utils/format';
import { CATEGORY_LABELS } from '../../utils/labels';

const DECISIONS = [
  { value: 'APPROVED', label: 'Approve', hint: 'The document is valid.' },
  { value: 'NEEDS_CORRECTION', label: 'Request a correction', hint: 'The applicant should fix something and upload again.' },
  { value: 'REJECTED', label: 'Reject', hint: 'The document cannot be accepted.' },
];
const DECISION_LABEL = Object.fromEntries(DECISIONS.map((d) => [d.value, d.label.toLowerCase()]));
const REVIEW_TITLES = { APPROVED: 'Approved', REJECTED: 'Rejected', NEEDS_CORRECTION: 'Correction requested' };

function DecisionForm({ documentId, onDone }) {
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm({ defaultValues: { decision: 'APPROVED', note: '' } });
  const [pending, setPending] = useState(null);
  const action = useAsyncAction();
  const decision = useWatch({ control, name: 'decision' });
  async function confirm() {
    const outcome = await action.run(() => decideDocument(documentId, pending));
    setPending(null);
    if (outcome.ok) onDone();
  }

  return (
    <>
      <form onSubmit={handleSubmit((values) => setPending(values))} noValidate className="space-y-5">
        {action.error && <Alert variant="error">{action.error.message}</Alert>}

        <fieldset className="space-y-2">
          <legend className="mb-1.5 text-sm font-medium text-ink">Your decision</legend>
          {DECISIONS.map((d) => (
            <label
              key={d.value}
              className="flex cursor-pointer gap-3 rounded-md border border-line bg-white p-3 has-checked:border-brand-700 has-checked:bg-brand-50"
            >
              <input type="radio" value={d.value} className="mt-1" {...register('decision')} />
              <span>
                <span className="block font-medium text-ink">{d.label}</span>
                <span className="block text-sm text-ink-soft">{d.hint}</span>
              </span>
            </label>
          ))}
        </fieldset>

        <Textarea
          label={decision === 'APPROVED' ? 'Note (optional)' : 'Explanation for the applicant'}
          hint={decision === 'APPROVED' ? undefined : 'Required. Say exactly what is wrong or what to fix.'}
          maxLength={1000}
          error={errors.note?.message}
          {...register('note', {
            validate: (value, formValues) =>
              formValues.decision === 'APPROVED' ||
              value.trim().length >= 5 ||
              'Explain the decision (at least 5 characters) so the applicant knows what to fix.',
          })}
        />

        <Button type="submit">Review decision</Button>
      </form>

      <Modal open={Boolean(pending)} onClose={() => setPending(null)} title="Confirm your decision">
        {pending && (
          <div>
            <p className="text-ink-soft">
              You are about to <strong className="text-ink">{DECISION_LABEL[pending.decision]}</strong> this
              document. The applicant will be notified, and this can't be undone.
            </p>
            {pending.note.trim() && (
              <blockquote className="mt-4 border-l-4 border-brand-300 pl-3 text-sm text-ink-soft">
                {pending.note.trim()}
              </blockquote>
            )}
            <div className="mt-6 flex justify-end gap-3">
              <Button variant="secondary" onClick={() => setPending(null)}>
                Go back
              </Button>
              <Button onClick={confirm} loading={action.loading}>
                Confirm decision
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}

const loadOfficers = () => listUsers({ role: 'VERIFICATION_OFFICER', isActive: true, pageSize: 50 });

function AssignForm({ documentId, onDone }) {
  const officers = useApiQuery(loadOfficers);
  const [officerId, setOfficerId] = useState('');
  const action = useAsyncAction();

  async function assign() {
    const outcome = await action.run(() => assignDocument(documentId, officerId));
    if (outcome.ok) onDone();
  }

  const options = (officers.data?.users || []).map((u) => ({ value: u.id, label: u.fullName }));

  return (
    <div className="mt-5 border-t border-line pt-5">
      <h3 className="font-semibold">Assign to an officer</h3>
      {action.error && (
        <Alert variant="error" className="mt-3">
          {action.error.message}
        </Alert>
      )}
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <Select
          label="Officer"
          placeholder="Choose an officer…"
          options={options}
          value={officerId}
          onChange={(event) => setOfficerId(event.target.value)}
          className="min-w-56 flex-1"
        />
        <Button onClick={assign} disabled={!officerId} loading={action.loading}>
          Assign
        </Button>
      </div>
    </div>
  );
}

function Content({ document, reload }) {
  const { user } = useAuth();
  const isAdmin = user.role === 'ADMIN';
  const download = useAsyncAction();
  const claim = useAsyncAction();
  const [decided, setDecided] = useState(false);

  const reviewable = document.isCurrent && document.status === 'PENDING';
  const assignee = document.assignedOfficer;
  const mine = assignee?.id === user.id;
  const canDecide = reviewable && (!assignee || mine || isAdmin);

  async function changeClaim(fn) {
    const outcome = await claim.run(() => fn(document.id));
    if (outcome.ok) reload();
  }

  const history = document.reviews.map((r) => ({
    id: r.id,
    title: REVIEW_TITLES[r.newStatus] || r.newStatus,
    detail: r.note,
    meta: `${formatDateTime(r.createdAt)}${r.reviewerName ? ` · ${r.reviewerName}` : ''}`,
  }));

  return (
    <>
      <PageHeader
        title={CATEGORY_LABELS[document.category]}
        description={`From ${document.applicant.fullName} (${document.applicant.email})`}
        actions={<StatusBadge status={document.status} />}
      />

      {decided && (
        <Alert variant="success" title="Decision recorded" className="mb-6">
          The applicant has been notified.{' '}
          <Link to="/review/queue" className="font-medium underline underline-offset-4">
            Back to the queue
          </Link>
        </Alert>
      )}
      {!document.isCurrent && (
        <Alert variant="info" className="mb-6">
          This version was replaced by a newer upload.{' '}
          {document.replacedBy && (
            <Link to={`/review/documents/${document.replacedBy.id}`} className="font-medium underline underline-offset-4">
              Open the newer version
            </Link>
          )}
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <h2 className="text-xl font-semibold">Document</h2>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-sm text-ink-soft">File</dt>
                <dd className="font-medium">
                  {document.originalName} · {formatBytes(document.sizeBytes)}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-ink-soft">Version</dt>
                <dd className="font-medium">
                  {document.version}
                  {document.replaces && (
                    <>
                      {' · '}
                      <Link to={`/review/documents/${document.replaces.id}`} className="text-brand-800 underline underline-offset-4">
                        previous version
                      </Link>
                    </>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-ink-soft">Uploaded</dt>
                <dd className="font-medium">{formatDateTime(document.uploadedAt)}</dd>
              </div>
              <div>
                <dt className="text-sm text-ink-soft">Reviewer</dt>
                <dd className="font-medium">{assignee ? assignee.fullName : 'Unassigned'}</dd>
              </div>
            </dl>

            {(download.error || claim.error) && (
              <Alert variant="error" className="mt-4">
                {(download.error || claim.error).message}
              </Alert>
            )}

            <div className="mt-5 flex flex-wrap gap-3">
              <Button variant="secondary" loading={download.loading} onClick={() => download.run(() => downloadDocument(document.id))}>
                Download to inspect
              </Button>
              {reviewable && !assignee && (
                <Button variant="secondary" loading={claim.loading} onClick={() => changeClaim(claimDocument)}>
                  Claim for review
                </Button>
              )}
              {reviewable && assignee && (mine || isAdmin) && (
                <Button variant="secondary" loading={claim.loading} onClick={() => changeClaim(releaseDocument)}>
                  Release
                </Button>
              )}
            </div>
            <p className="mt-3 text-sm text-ink-faint">
              Downloads are recorded in the audit log.
            </p>

            {isAdmin && reviewable && <AssignForm documentId={document.id} onDone={reload} />}
          </Card>

          {canDecide && (
            <Card>
              <h2 className="mb-5 text-xl font-semibold">Decision</h2>
              <DecisionForm
                documentId={document.id}
                onDone={() => {
                  setDecided(true);
                  reload();
                }}
              />
            </Card>
          )}

          {reviewable && !canDecide && (
            <Alert variant="info">This document is assigned to {assignee.fullName}.</Alert>
          )}
        </div>

        <Card>
          <h2 className="mb-5 text-xl font-semibold">Review history</h2>
          {history.length === 0 ? (
            <p className="text-ink-soft">Not reviewed yet.</p>
          ) : (
            <Timeline items={history} />
          )}
        </Card>
      </div>
    </>
  );
}

export default function ReviewDocumentPage() {
  useDocumentTitle('Review document');
  const { id } = useParams();
  const loader = useCallback(() => getDocument(id), [id]);
  const query = useApiQuery(loader);

  return (
    <>
      <Link to="/review/queue" className="mb-4 inline-block text-sm font-medium text-brand-800 underline underline-offset-4">
        ← Review queue
      </Link>
      <Loadable query={query}>{(document) => <Content document={document} reload={query.reload} />}</Loadable>
    </>
  );
}