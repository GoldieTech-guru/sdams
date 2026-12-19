const base =
  'inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60';

const variants = {
  primary: 'bg-brand-800 text-white hover:bg-brand-900',
  secondary: 'border border-line bg-white text-ink hover:bg-brand-50',
  ghost: 'text-brand-800 hover:bg-brand-100/60',
  danger: 'bg-red-700 text-white hover:bg-red-800',
};

const sizes = {
  sm: 'h-8 px-3 text-sm',
  md: 'h-10 px-4 text-sm',
  lg: 'h-12 px-6 text-base',
};

export function buttonClasses({ variant = 'primary', size = 'md', className = '' } = {}) {
  return [base, variants[variant], sizes[size], className].filter(Boolean).join(' ');
}