import type { Metadata } from "next";
import Link from "next/link";
import ComingSoonBadge from "../../components/marketing/ComingSoonBadge";

export const metadata: Metadata = {
  title: "Pricing",
  description: "Aivora AI is free to use today, with fair daily limits on web and travel search. Paid plans are not yet available.",
};

const FREE_FEATURES = [
  "Unlimited AI chat, with a choice of model",
  "Tasks, reminders and expense tracking",
  "Chat with your uploaded PDFs",
  "Long-term memory of your preferences",
  "Today brief: weather, tasks, reminders and news",
  "Web search — 30 searches per day",
  "Flight and hotel search — 5 searches per day",
  "Voice input, read-aloud and voice mode",
  "30+ languages, including right-to-left scripts",
];

export default function PricingPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
      <h1 className="text-center text-3xl font-bold sm:text-4xl">Pricing</h1>
      <p className="mx-auto mt-3 max-w-xl text-center text-secondary">
        Aivora AI is free to use today. Paid plans are not yet available &mdash; when they launch, these terms will
        be updated first.
      </p>

      <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2">
        <div className="rounded-2xl border border-border bg-panel p-6 elevated-sm">
          <h2 className="text-xl font-semibold">Free</h2>
          <p className="mt-1 text-3xl font-bold">$0</p>
          <ul className="mt-5 space-y-2 text-sm text-secondary">
            {FREE_FEATURES.map((f) => (
              <li key={f} className="flex gap-2">
                <span aria-hidden="true" className="text-accent">
                  &#10003;
                </span>
                <span>{f}</span>
              </li>
            ))}
          </ul>
          <Link
            href="/sign-up"
            className="brand-gradient-bg mt-6 block rounded-full px-5 py-2.5 text-center text-sm font-semibold text-white"
          >
            Get started free
          </Link>
        </div>

        <div className="rounded-2xl border border-border bg-panel p-6 elevated-sm">
          <h2 className="flex items-center text-xl font-semibold">
            Pro
            <ComingSoonBadge />
          </h2>
          <p className="mt-1 text-3xl font-bold text-muted">TBD</p>
          <p className="mt-5 text-sm text-secondary">
            A paid tier with higher daily limits and priority access is planned, but not live yet &mdash; there is no
            checkout today and nothing will be charged. Daily limits and price will be announced before launch.
          </p>
          <Link
            href="/contact"
            className="mt-6 block rounded-full border border-border px-5 py-2.5 text-center text-sm font-semibold text-foreground hover:bg-surface"
          >
            Get notified
          </Link>
        </div>
      </div>

      <p className="mx-auto mt-10 max-w-xl text-center text-xs text-muted">
        Daily limits reset at midnight and exist to keep the service fair for everyone while it&rsquo;s free. See our{" "}
        <Link href="/refund" className="underline">
          Refund Policy
        </Link>{" "}
        for how refunds will work once paid plans launch.
      </p>
    </div>
  );
}
