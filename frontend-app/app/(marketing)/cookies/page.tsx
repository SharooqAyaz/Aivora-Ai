import type { Metadata } from "next";
import LegalBanner from "../../components/marketing/LegalBanner";

export const metadata: Metadata = {
  title: "Cookie Policy",
  description: "Which cookies Aivora AI uses, and why.",
};

export default function CookiesPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
      <LegalBanner />
      <h1 className="text-3xl font-bold sm:text-4xl">Cookie Policy</h1>
      <p className="mt-2 text-sm text-muted">
        Effective date: [DATE] &middot; Last updated: [DATE]
      </p>

      <div className="mt-8 space-y-6 text-sm leading-relaxed text-[var(--prose)]">
        <section>
          <h2 className="text-lg font-semibold text-foreground">1. What cookies are</h2>
          <p>
            Cookies are small pieces of data stored in your browser that let a website remember information between
            visits.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-foreground">2. Cookies we use</h2>
          <ul className="ms-5 list-disc space-y-1">
            <li><strong>Essential / authentication cookies</strong> &mdash; set by our authentication provider, Clerk, to keep you signed in and secure your session. Aivora AI does not work without these.</li>
            <li><strong>Preference cookies</strong> &mdash; store small settings such as your chosen language or city, so you don&rsquo;t have to re-enter them every visit.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-foreground">3. What we don&rsquo;t use</h2>
          <p>
            We do not use advertising cookies, and we do not currently run any analytics or tracking cookies. If
            that changes, this policy will be updated first.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-foreground">4. Managing cookies</h2>
          <p>
            Most browsers let you block or delete cookies in their settings. Blocking essential cookies will
            prevent you from staying signed in to Aivora AI.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-foreground">5. Changes to this policy</h2>
          <p>We may update this policy from time to time. The &ldquo;Last updated&rdquo; date above reflects the latest revision.</p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-foreground">6. Contact</h2>
          <p>Questions? Email [SUPPORT_EMAIL] or use our <a href="/contact" className="text-accent underline">Contact page</a>.</p>
        </section>
      </div>
    </div>
  );
}
