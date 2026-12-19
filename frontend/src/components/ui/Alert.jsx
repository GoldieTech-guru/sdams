import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';

const STYLES = {
  error: { box: 'border-red-200 bg-red-50 text-red-900', Icon: AlertTriangle, role: 'alert' },
  success: { box: 'border-emerald-200 bg-emerald-50 text-emerald-900', Icon: CheckCircle2, role: 'status' },
  info: { box: 'border-brand-200 bg-brand-50 text-brand-900', Icon: Info, role: 'status' },
};

export default function Alert({ variant = 'info', title, children, className = '' }) {
  const { box, Icon, role } = STYLES[variant];
  return (
    <div role={role} className={`flex gap-3 rounded-md border p-3.5 text-sm ${box} ${className}`}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div>
        {title && <p className="font-semibold">{title}</p>}
        <div>{children}</div>
      </div>
    </div>
  );
}