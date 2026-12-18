export default function LegalBanner() {
  return (
    <div role="note" className="mb-8 rounded-xl border border-[var(--legal-border)] bg-[var(--legal-bg)] px-4 py-3 text-sm text-[var(--legal-fg)]">
      <strong className="font-semibold">Draft</strong> &mdash; review with a legal professional before launch.
    </div>
  );
}
