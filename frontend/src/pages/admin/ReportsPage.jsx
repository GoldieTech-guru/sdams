import { useState } from 'react';
import { downloadReport } from '../../api/admin';
import PageHeader from '../../components/PageHeader';
import Alert from '../../components/ui/Alert';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import TextField from '../../components/ui/TextField';
import { useAsyncAction } from '../../hooks/useAsyncAction';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

const REPORTS = [
  {
    kind: 'appointments',
    title: 'Appointments',
    text: 'Every appointment in the date range (by its start date): status, applicant, type, and times.',
  },
  {
    kind: 'documents',
    title: 'Documents',
    text: 'Every document uploaded in the date range: applicant, category, status, version, and size. File names are left out.',
  },
];

function ReportCard({ report, from, to }) {
  const action = useAsyncAction();
  const [done, setDone] = useState(false);

  async function download() {
    setDone(false);
    const outcome = await action.run(() => downloadReport(report.kind, { from: from || undefined, to: to || undefined }));
    setDone(outcome.ok);
  }

  return (
    <Card>
      <h2 className="text-xl font-semibold">{report.title}</h2>
      <p className="mt-2 text-ink-soft">{report.text}</p>
      {action.error && (
        <Alert variant="error" className="mt-4">
          {action.error.message}
        </Alert>
      )}
      {done && (
        <Alert variant="success" className="mt-4">
          Downloaded.
        </Alert>
      )}
      <Button className="mt-5" loading={action.loading} onClick={download}>
        Download CSV
      </Button>
    </Card>
  );
}

export default function ReportsPage() {
  useDocumentTitle('Reports');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  return (
    <>
      <PageHeader title="Reports" description="Export data as CSV files for spreadsheets. Dates are Lagos calendar days, inclusive." />

      <Alert variant="info" title="Handle exports with care" className="mb-6">
        Reports contain applicants' names and email addresses. Every export is recorded in the audit log.
        Leave both dates empty to export everything (up to 5,000 rows).
      </Alert>

      <div className="mb-6 grid max-w-xl gap-4 sm:grid-cols-2">
        <TextField label="From" type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
        <TextField label="To" type="date" value={to} onChange={(event) => setTo(event.target.value)} />
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {REPORTS.map((report) => (
          <ReportCard key={report.kind} report={report} from={from} to={to} />
        ))}
      </div>
    </>
  );
}