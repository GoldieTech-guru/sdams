import { forwardRef, useId } from 'react';

// A labelled input. The error and hint are linked to it for screen readers.
const TextField = forwardRef(function TextField(
  { label, error, hint, adornment, className = '', ...props },
  ref,
) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          ref={ref}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy}
          className={`block h-11 w-full rounded-md border bg-white px-3 text-base text-ink placeholder:text-ink-faint/70 focus:outline-2 focus:outline-brand-600 ${
            adornment ? 'pr-11' : ''
          } ${error ? 'border-red-600' : 'border-line hover:border-brand-300'}`}
          {...props}
        />
        {adornment && <div className="absolute inset-y-0 right-1 flex items-center">{adornment}</div>}
      </div>
      {hint && (
        <p id={hintId} className="mt-1.5 text-sm text-ink-faint">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="mt-1.5 text-sm font-medium text-red-700">
          {error}
        </p>
      )}
    </div>
  );
});

export default TextField;