export default function Logo({ showText = true, className = '' }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="7" className="fill-brand-900" />
        <path
          d="M16 6.5 7.5 9.7v6.1c0 5.1 3.6 8.4 8.5 9.7 4.9-1.3 8.5-4.6 8.5-9.7V9.7L16 6.5Z"
          fill="none"
          stroke="#fff"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path
          d="m12.5 16.2 2.4 2.4 4.6-4.9"
          fill="none"
          className="stroke-accent-400"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {showText && (
        <span className="font-serif text-lg font-semibold tracking-tight text-brand-950">SDAMS</span>
      )}
    </span>
  );
}