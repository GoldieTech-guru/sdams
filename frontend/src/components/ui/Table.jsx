export function Table({ caption, children }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-line bg-white">
      <table className="min-w-full text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        {children}
      </table>
    </div>
  );
}

export const Thead = ({ children }) => (
  <thead className="bg-brand-50 text-xs uppercase tracking-wide text-ink-soft">{children}</thead>
);

export const Th = ({ children, className = '' }) => (
  <th scope="col" className={`px-4 py-3 font-semibold ${className}`}>
    {children}
  </th>
);

export const Tr = ({ children }) => <tr className="border-t border-line align-top">{children}</tr>;

export const Td = ({ children, className = '' }) => <td className={`px-4 py-3 ${className}`}>{children}</td>;