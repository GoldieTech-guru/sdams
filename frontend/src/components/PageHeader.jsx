export default function PageHeader({ title, description, actions }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
        <span aria-hidden="true" className="mt-3 block h-1 w-12 rounded-full bg-accent-400" />
        {description && <p className="mt-3 max-w-2xl text-ink-soft">{description}</p>}
      </div>
      {actions && <div className="flex gap-3">{actions}</div>}
    </div>
  );
}