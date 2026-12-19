import Button from './Button';

export default function Pagination({ meta, onPage }) {
  if (!meta || meta.total === 0) return null;
  const pages = Math.max(1, Math.ceil(meta.total / meta.pageSize));

  return (
    <nav aria-label="Pagination" className="mt-4 flex items-center justify-between gap-4 text-sm text-ink-soft">
      <p>
        {pages > 1 ? `Page ${meta.page} of ${pages} · ` : ''}
        {meta.total} total
      </p>
      {pages > 1 && (
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}>
            Previous
          </Button>
          <Button size="sm" variant="secondary" disabled={meta.page >= pages} onClick={() => onPage(meta.page + 1)}>
            Next
          </Button>
        </div>
      )}
    </nav>
  );
}