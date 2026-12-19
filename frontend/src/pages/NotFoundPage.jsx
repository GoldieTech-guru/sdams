import LinkButton from '../components/ui/LinkButton';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

export default function NotFoundPage() {
  useDocumentTitle('Page not found');

  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <p className="text-sm font-semibold uppercase tracking-wider text-accent-600">Error 404</p>
      <h1 className="mt-3 text-3xl font-semibold">We can't find that page</h1>
      <p className="mt-3 text-ink-soft">The link may be wrong, or the page may have moved.</p>
      <LinkButton to="/" className="mt-6">
        Go to the home page
      </LinkButton>
    </div>
  );
}