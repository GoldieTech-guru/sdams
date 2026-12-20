export default function Card({ className = '', children, ...props }) {
  return (
    <div
      className={`rounded-xl border border-line bg-white p-5 shadow-sm shadow-brand-900/5 ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}