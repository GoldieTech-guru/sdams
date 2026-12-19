export default function Card({ className = '', children, ...props }) {
  return (
    <div className={`rounded-lg border border-line bg-white p-5 ${className}`} {...props}>
      {children}
    </div>
  );
}