import type { Metadata } from "next";
import ComingSoonBadge from "../../components/marketing/ComingSoonBadge";

export const metadata: Metadata = {
  title: "Features",
  description: "Everything Aivora AI can do today: chat, tasks, reminders, expenses, PDFs, memory, web search, travel search, voice and 30+ languages.",
};

const AVAILABLE = [
  {
    title: "AI chat with model choice",
    body: "A fast, helpful assistant you can talk to in plain language. Pick between GPT-OSS 120B and Llama 3.3 70B depending on what you need.",
  },
  {
    title: "Tasks, reminders & expenses by chat",
    body: "Just say what you want — \"add a task to renew my passport\", \"remind me at 6pm to pick up the kids\", \"log $15 for lunch\" — and Aivora handles the rest.",
  },
  {
    title: "Chat with your PDFs",
    body: "Upload a document and ask questions about it. Aivora searches the text you uploaded to answer.",
  },
  {
    title: "Memory",
    body: "Tell Aivora something worth remembering once (a preference, a recurring detail) and it will recall it in later conversations.",
  },
  {
    title: "Live web search & weather",
    body: "For anything time-sensitive — news, prices, current events — Aivora searches the web and cites its sources. Weather lookups use live forecast data.",
  },
  {
    title: "Daily \"Today\" brief",
    body: "One screen with today's weather, your open tasks and reminders, your spending so far, and top headlines.",
  },
  {
    title: "Find flights & hotels",
    body: "Ask for flights or hotels and Aivora compares real options side by side. Booking always happens on the airline or hotel's own site — Aivora itself never books anything for you.",
  },
  {
    title: "Voice input, read-aloud & voice mode",
    body: "Speak instead of typing, have replies read back to you, or go fully hands-free with voice mode.",
  },
  {
    title: "30+ languages",
    body: "The whole interface and the AI's replies switch language together, including right-to-left scripts like Urdu, Arabic, Persian and Hebrew.",
  },
  {
    title: "Private by default",
    body: "Sign in and your tasks, chats, documents and memory are yours alone — no one else sees them.",
  },
  {
    title: "Works everywhere",
    body: "A responsive layout that works on phone, tablet and laptop.",
  },
];

const COMING_SOON = [
  "Meeting scheduling and calendar integration",
  "Restaurant discovery and reservation help",
  "Doctor appointment assistance",
  "Email and push notification reminders",
  "An installable mobile app",
  "Paid plans checkout",
];

export default function FeaturesPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6">
      <h1 className="text-3xl font-bold sm:text-4xl">Features</h1>
      <p className="mt-3 max-w-2xl text-secondary">
        Everything below is live today. Nothing here is a promise about things we haven&rsquo;t built yet —
        see the Coming soon section for that.
      </p>

      <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2">
        {AVAILABLE.map((f) => (
          <section key={f.title} className="rounded-xl border border-border bg-panel p-6 elevated-sm">
            <h2 className="text-base font-semibold text-foreground">{f.title}</h2>
            <p className="mt-2 text-sm text-secondary">{f.body}</p>
          </section>
        ))}
      </div>

      <section className="mt-14">
        <h2 className="text-2xl font-bold">Coming soon</h2>
        <p className="mt-2 text-sm text-secondary">
          These are planned but not available yet. We won&rsquo;t say they work until they do.
        </p>
        <ul className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {COMING_SOON.map((c) => (
            <li key={c} className="flex items-center justify-between rounded-xl border border-border bg-panel p-4 text-sm text-secondary">
              {c}
              <ComingSoonBadge />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
