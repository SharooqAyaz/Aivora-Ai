import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "About",
  description: "Aivora AI's mission, vision and values.",
};

const VALUES = [
  { title: "Innovation", body: "We build with current AI capabilities, honestly, rather than overselling what's possible." },
  { title: "Simplicity", body: "One chat box should be enough to manage your tasks, reminders, expenses and questions." },
  { title: "Customer experience", body: "Fast replies, a clean interface, and support for the language you think in." },
  { title: "Trust and transparency", body: "We say what Aivora can and can't do today, and we never pretend a feature works before it does." },
  { title: "Global accessibility", body: "30+ languages and right-to-left support, so more people can use it comfortably." },
];

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
      <h1 className="text-3xl font-bold sm:text-4xl">About Aivora AI</h1>

      <section className="mt-8">
        <h2 className="text-xl font-semibold">Our mission</h2>
        <p className="mt-2 text-secondary">
          To give everyone a single, intelligent assistant that handles the small, recurring parts of daily life
          &mdash; tasks, reminders, expenses, questions about your own documents &mdash; through plain conversation,
          in the language you&rsquo;re most comfortable in.
        </p>
      </section>

      <section className="mt-8">
        <h2 className="text-xl font-semibold">Our vision</h2>
        <p className="mt-2 text-secondary">
          A personal assistant that genuinely saves you time, is honest about its limits, and respects your privacy
          by default.
        </p>
      </section>

      <section className="mt-8">
        <h2 className="text-xl font-semibold">What we do</h2>
        <p className="mt-2 text-secondary">
          Aivora AI is a chat-first assistant: you talk to it, and it calls the right tool behind the scenes &mdash;
          adding a task, setting a reminder, logging an expense, searching the web, checking the weather, comparing
          flights and hotels, or answering from a PDF you uploaded. See the{" "}
          <a href="/features" className="text-accent underline">Features</a> page for the full, honest list of
          what works today.
        </p>
      </section>

      <section className="mt-8">
        <h2 className="text-xl font-semibold">Our values</h2>
        <ul className="mt-4 space-y-4">
          {VALUES.map((v) => (
            <li key={v.title}>
              <h3 className="font-semibold text-foreground">{v.title}</h3>
              <p className="text-sm text-secondary">{v.body}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
