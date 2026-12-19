export default function SkipLink() {
  return (
    <a
      href="#main"
      className="sr-only rounded-md bg-brand-900 px-4 py-2 text-sm font-medium text-white focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50"
    >
      Skip to main content
    </a>
  );
}