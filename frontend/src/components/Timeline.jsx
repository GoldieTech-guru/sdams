export default function Timeline({ items }) {
  return (
    <ol className="relative space-y-5 border-l border-line pl-6">
      {items.map((item) => (
        <li key={item.id} className="relative">
          <span
            aria-hidden="true"
            className="absolute -left-[31px] top-1.5 h-2.5 w-2.5 rounded-full bg-brand-500 ring-4 ring-white"
          />
          <p className="text-sm font-medium text-ink">{item.title}</p>
          {item.detail && <p className="mt-0.5 text-sm text-ink-soft">{item.detail}</p>}
          <p className="mt-0.5 text-xs text-ink-faint">{item.meta}</p>
        </li>
      ))}
    </ol>
  );
}