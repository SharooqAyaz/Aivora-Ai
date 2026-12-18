import Link from "next/link";
import Image from "next/image";
import SiteHeader from "./SiteHeader";
import SiteFooter from "./SiteFooter";
import ComingSoonBadge from "./ComingSoonBadge";
import logo from "../../../public/logo.png";

const FEATURES = [
  { title: "AI chat, your choice of model", body: "Fast, helpful answers from GPT-OSS 120B or Llama 3.3 70B." },
  { title: "Tasks, reminders & expenses", body: "Just say it in chat: “remind me to...”, “add $12 for lunch”, “add a task to...”." },
  { title: "Chat with your PDFs", body: "Upload a document and ask questions about what's inside it." },
  { title: "Memory", body: "Tell Aivora your preferences once and it remembers them for next time." },
  { title: "Live web search & weather", body: "Current information and forecasts, with source links when it searches." },
  { title: "Daily “Today” brief", body: "Weather, open tasks, reminders and top headlines in one glance." },
  { title: "Find flights & hotels", body: "Compare real options side by side, then book on the airline or hotel's own site — Aivora never books for you." },
  { title: "Voice input & voice mode", body: "Talk to Aivora and have it read replies back, hands-free." },
  { title: "30+ languages", body: "The whole app and the AI's replies switch language, including right-to-left scripts." },
  { title: "Private by default", body: "Sign in and your tasks, chats and documents are yours alone." },
  { title: "Any device", body: "Works on your phone, tablet and laptop." },
];

const HOW_IT_WORKS = [
  { step: "1", title: "Sign in", body: "Create a free account in seconds." },
  { step: "2", title: "Just talk to it", body: "Ask a question, hand it a task, or upload a PDF and ask about it." },
  { step: "3", title: "Stay on top of things", body: "Open your Today brief for weather, tasks, reminders and news at a glance." },
];

const LANGUAGE_CHIPS = [
  "English", "اردو", "العربية", "Español", "Français", "हिन्दी", "中文", "Português",
  "Deutsch", "Русский", "Türkçe", "বাংলা",
];

export default function LandingPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <SiteHeader />

      <main className="flex-1">
        {/* Hero */}
        <section className="mx-auto flex max-w-6xl flex-col items-center gap-8 px-4 pb-12 pt-14 text-center sm:px-6 sm:pt-20">
          <Image src={logo} alt="Aivora AI" width={88} height={90} priority className="rounded-2xl" />
          <h1 className="max-w-3xl text-3xl font-bold tracking-tight sm:text-5xl">
            Your world. Your tasks. One intelligent assistant.
          </h1>
          <p className="max-w-xl text-base text-secondary sm:text-lg">
            Aivora AI chats with you to manage tasks, reminders and expenses, answers questions from your own
            documents, searches the web, and remembers what matters &mdash; in 30+ languages.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link href="/sign-up" className="brand-gradient-bg rounded-full px-6 py-3 text-sm font-semibold text-white">
              Get started
            </Link>
            <Link
              href="/features"
              className="rounded-full border border-border bg-panel px-6 py-3 text-sm font-semibold text-foreground hover:bg-surface"
            >
              See features
            </Link>
          </div>

          {/* Static chat mockup */}
          <div className="mt-6 w-full max-w-md rounded-2xl border border-border bg-panel p-4 text-start elevated-sm">
            <div className="mb-3 flex items-center gap-2 text-xs font-medium text-muted">
              <Image src={logo} alt="" width={20} height={20} className="rounded-md" aria-hidden="true" />
              Aivora AI
            </div>
            <div className="flex flex-col gap-2">
              <p className="brand-gradient-bg ms-auto w-fit max-w-[85%] rounded-2xl px-4 py-2 text-sm text-white">
                Remind me to call the bank tomorrow at 5pm, and add $40 for groceries today.
              </p>
              <p className="w-fit max-w-[85%] rounded-2xl border border-border bg-panel px-4 py-2 text-sm text-foreground">
                Done &mdash; reminder set for tomorrow at 5:00 PM, and I&rsquo;ve logged $40 under Groceries.
                Anything else?
              </p>
            </div>
          </div>
        </section>

        {/* Feature grid */}
        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <h2 className="text-center text-2xl font-bold sm:text-3xl">Available now</h2>
          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.title} className="rounded-xl border border-border bg-panel p-5 elevated-sm">
                <h3 className="text-sm font-semibold text-foreground">{f.title}</h3>
                <p className="mt-1 text-sm text-secondary">{f.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section className="bg-panel py-12">
          <div className="mx-auto max-w-5xl px-4 sm:px-6">
            <h2 className="text-center text-2xl font-bold sm:text-3xl">How it works</h2>
            <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-3">
              {HOW_IT_WORKS.map((s) => (
                <div key={s.step} className="text-center">
                  <div className="brand-gradient-bg mx-auto flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold text-white">
                    {s.step}
                  </div>
                  <h3 className="mt-3 text-sm font-semibold">{s.title}</h3>
                  <p className="mt-1 text-sm text-secondary">{s.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Languages strip */}
        <section className="mx-auto max-w-5xl px-4 py-12 text-center sm:px-6">
          <h2 className="text-2xl font-bold sm:text-3xl">Speaks your language</h2>
          <p className="mx-auto mt-2 max-w-xl text-sm text-secondary">
            30+ languages, including right-to-left scripts like Urdu and Arabic. The app and the AI&rsquo;s replies
            switch together.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {LANGUAGE_CHIPS.map((l) => (
              <span key={l} className="rounded-full border border-border bg-panel px-3 py-1 text-sm text-secondary">
                {l}
              </span>
            ))}
            <span className="rounded-full border border-border bg-panel px-3 py-1 text-sm text-secondary">+ more</span>
          </div>
        </section>

        {/* Pricing teaser */}
        <section className="bg-panel py-12">
          <div className="mx-auto max-w-4xl px-4 sm:px-6">
            <h2 className="text-center text-2xl font-bold sm:text-3xl">Free to start</h2>
            <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-border p-6">
                <h3 className="text-lg font-semibold">Free</h3>
                <p className="mt-1 text-sm text-secondary">
                  Full chat assistant, tasks, reminders, expenses, PDFs and memory, with fair daily limits on web
                  search and travel search.
                </p>
              </div>
              <div className="rounded-xl border border-border p-6">
                <h3 className="flex items-center text-lg font-semibold">
                  Pro
                  <ComingSoonBadge />
                </h3>
                <p className="mt-1 text-sm text-secondary">Higher daily limits and priority access, planned for later.</p>
              </div>
            </div>
            <div className="mt-6 text-center">
              <Link href="/pricing" className="text-sm font-semibold text-accent hover:underline">
                See full pricing &rarr;
              </Link>
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
          <h2 className="text-2xl font-bold sm:text-3xl">Ready to get things done?</h2>
          <p className="mt-2 text-sm text-secondary">Sign in and tell Aivora what you need &mdash; it&rsquo;s free to start.</p>
          <div className="mt-6">
            <Link href="/sign-up" className="brand-gradient-bg rounded-full px-6 py-3 text-sm font-semibold text-white">
              Get started
            </Link>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
