import type { Metadata } from "next";
import LegalBanner from "../../components/marketing/LegalBanner";

export const metadata: Metadata = {
  title: "Refund Policy",
  description: "Aivora AI's refund policy for paid plans.",
};

export default function RefundPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
      <LegalBanner />
      <h1 className="text-3xl font-bold sm:text-4xl">Refund Policy</h1>
      <p className="mt-2 text-sm text-muted">
        Effective date: [DATE] &middot; Last updated: [DATE]
      </p>

      <div className="mt-8 space-y-6 text-sm leading-relaxed text-[var(--prose)]">
        <section>
          <h2 className="text-lg font-semibold text-foreground">1. No paid plans today</h2>
          <p>
            Aivora AI currently offers only a Free tier. We do not collect any payment, and there is no checkout
            flow in the product today &mdash; so there is nothing to refund.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-foreground">2. When paid plans launch</h2>
          <p>
            If and when a paid Pro plan becomes available, this policy will be updated in advance, before any
            customer is charged, to describe clearly how billing, cancellation and refunds work.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-foreground">3. Questions</h2>
          <p>
            If you believe you were charged in error, or have any billing question, contact us immediately at
            [SUPPORT_EMAIL] or via our <a href="/contact" className="text-accent underline">Contact page</a>.
          </p>
        </section>
      </div>
    </div>
  );
}
