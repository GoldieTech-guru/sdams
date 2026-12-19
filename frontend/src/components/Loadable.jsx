import Alert from './ui/Alert';
import Button from './ui/Button';
import PageLoader from './ui/PageLoader';

// Renders children(data) once data exists; otherwise a loader or a retryable error.
export default function Loadable({ query, children }) {
  if (query.status === 'error') {
    return (
      <Alert variant="error" title="We couldn't load this">
        <p>{query.error.message}</p>
        <Button size="sm" variant="secondary" className="mt-3" onClick={query.reload}>
          Try again
        </Button>
      </Alert>
    );
  }
  if (query.data === null) return <PageLoader />;
  return children(query.data);
}