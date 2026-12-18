import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "FAQ",
  description: "Frequently asked questions about Aivora AI: pricing, privacy, languages, travel search and more.",
};

const FAQS = [
  {
    q: "What is Aivora AI?",
    a: "A personal AI assistant you talk to in a single chat. It can manage your tasks, reminders and expenses, answer questions about documents you upload, search the web, check the weather, and compare flights and hotels.",
  },
  {
    q: "How does it work?",
    a: "You chat with it in plain language. Behind the scenes, the AI decides which tool to use — adding a task, setting a reminder, logging an expense, searching the web, and so on — and replies with the result.",
  },
  {
    q: "What languages does it support?",
    a: "30+ languages, including right-to-left scripts like Urdu, Arabic, Persian and Hebrew. The interface and the AI's replies switch together.",
  },
  {
    q: "Is it free?",
    a: "Yes, there's a Free tier with fair daily limits on web and travel search. A Pro tier with higher limits is planned but not available yet — see our Pricing page.",
  },
  {
    q: "Can it book flights or hotels for me?",
    a: "No. Aivora finds and compares real flight and hotel options, but booking always happens on the airline or hotel's own website. Aivora itself never completes a booking or payment.",
  },
  {
    q: "Can it schedule meetings, book restaurants, or help with doctor appointments?",
    a: "Not yet. Meeting scheduling, restaurant discovery/reservations and doctor appointment assistance are planned but not built yet.",
  },
  {
    q: "Is there a mobile app?",
    a: "Not yet as an installable app, but the website works fully in your phone's browser today. An installable app is planned.",
  },
  {
    q: "Is my data private?",
    a: "Yes. You sign in, and your tasks, reminders, expenses, chats, memory and uploaded documents are tied to your account only — no one else can see them.",
  },
  {
    q: "Can the AI be wrong?",
    a: "Yes. Like any AI assistant, it can make mistakes or misunderstand you. Always double-check anything important — especially prices, dates, availability and factual claims — before relying on it.",
  },
  {
    q: "Does it replace a doctor, lawyer, financial advisor or other professional?",
    a: "No. Aivora is a general assistant, not a licensed professional. For medical, legal, financial or other professional advice, consult a qualified person.",
  },
  {
    q: "How do I delete my data?",
    a: "Contact support with the email on your account and ask for deletion. See our Privacy Policy for details on retention and deletion.",
  },
  {
    q: "How do I contact support?",
    a: "Use the Contact page, or email the support address listed there.",
  },
];

export default function FaqPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
      <h1 className="text-3xl font-bold sm:text-4xl">Frequently asked questions</h1>

      <div className="mt-8 space-y-3">
        {FAQS.map((item) => (
          <details key={item.q} className="group rounded-xl border border-border bg-panel p-4 open:elevated-sm">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-foreground marker:content-none [&::-webkit-details-marker]:hidden">
              {item.q}
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                className="h-4 w-4 shrink-0 text-muted transition-transform duration-150 group-open:rotate-180"
              >
                <path
                  d="M5 7.5 10 12.5 15 7.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </summary>
            <p className="mt-3 text-sm text-secondary">{item.a}</p>
          </details>
        ))}
      </div>
    </div>
  );
}
