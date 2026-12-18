"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth, useClerk, UserButton, Show } from "@clerk/nextjs";
import { useTheme } from "next-themes";
import Image from "next/image";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import logoMark from "../public/logo-mark.png";
import LandingPage from "./components/marketing/LandingPage";
import ThemeToggle from "./components/ThemeToggle";

type FlightOption = {
  price: number | null;
  airline: string;
  departure_airport: string;
  departure_time: string;
  arrival_airport: string;
  arrival_time: string;
  duration_minutes: number | null;
  stops: number;
  layover_cities: string[];
  link: string;
};
type HotelOption = {
  name: string;
  price_per_night: number | null;
  total_price: number | null;
  rating: number | null;
  star_class: number | null;
  area: string;
  thumbnail: string;
  link: string;
};
type Travel = { flights: FlightOption[]; hotels: HotelOption[]; currency: string };
type Msg = { role: "user" | "assistant"; content: string; travel?: Travel; travelExpired?: boolean };
type StoredMsg = { role: "user" | "assistant"; content: string; travelExpired?: boolean };
type Chat = { id: string; title: string; messages: StoredMsg[]; updatedAt: number };
type State = {
  now: string; total: number; docs: string[];
  todos: { id: number; text: string; done: number }[];
  reminders: { id: number; text: string; due: string }[];
  expenses: { id: number; amount: number; category: string; note: string }[];
  memories: { id: number; text: string }[];
};
// Falls back to this (instead of crashing on an error body like {"detail": "..."})
// when /state doesn't return ok, or the body isn't actually shaped like a State.
const EMPTY_STATE: State = { now: "", total: 0, docs: [], todos: [], reminders: [], expenses: [], memories: [] };
function isValidState(x: unknown): x is State {
  if (!x || typeof x !== "object") return false;
  const o = x as Record<string, unknown>;
  return Array.isArray(o.todos) && Array.isArray(o.reminders)
    && Array.isArray(o.expenses) && Array.isArray(o.memories) && Array.isArray(o.docs);
}
type Brief = {
  now: string;
  weather: {
    city: string; temperature: number; condition: string;
    forecast: { date: string; min: number; max: number; condition: string }[];
  } | null;
  todos: { id: number; text: string; done: number }[];
  reminders: { id: number; text: string; due: string }[];
  expenses: { today: number; month: number };
  news: { title: string; url: string }[];
};
type View = "chat" | "today" | "todo" | "reminders" | "expenses" | "memory" | "docs";
const API = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

// ---------- Web Speech API (not in TS's DOM lib) ----------
type SpeechAlternative = { transcript: string };
type SpeechResult = { [index: number]: SpeechAlternative; length: number; isFinal?: boolean };
type SpeechResultList = { [index: number]: SpeechResult; length: number };
type SpeechRecognitionEventLike = { results: SpeechResultList };
type SpeechRecognitionErrorEventLike = { error: string };
type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  }
}

function getRecognitionCtor(): SpeechRecognitionCtor | undefined {
  if (typeof window === "undefined") return undefined;
  return window.SpeechRecognition || window.webkitSpeechRecognition;
}

function hydrateMessages(msgs: StoredMsg[]): Msg[] {
  return msgs.map((m) => ({ role: m.role, content: m.content, travelExpired: m.travelExpired }));
}

function newId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}

const EN: Record<string, string> = {
  brand: "Aivora AI", search: "Search", newChat: "New chat", history: "History",
  chat: "Chat", today: "Today", todo: "Todo", reminders: "Reminders", expenses: "Expenses", memory: "Memory", pdfs: "PDFs",
  greetMorning: "Good morning", greetAfternoon: "Good afternoon", greetEvening: "Good evening",
  cityPlaceholder: "Enter your city", noCity: "Set your city to see the weather",
  weatherTitle: "Weather", tasksTitle: "Open tasks", newsTitle: "Top headlines",
  spendingToday: "Today", spendingMonth: "This month",
  noNews: "No news available", weatherUnavailable: "Could not load weather",
  loadingBrief: "Loading...",
  welcome1: "Hi, I'm Aivora. What can I help with?", welcome2: "today?",
  sub: "Tasks, reminders, expenses and your documents, all in one chat.",
  placeholder: "Ask anything...", send: "Send",
  chipTask: "Add task", chipReminder: "Set reminder", chipExpense: "Log expense", chipPdf: "Ask my PDF",
  statTasks: "Open tasks", statNext: "Next reminder", statSpent: "Spent this month",
  noTodos: "No tasks yet", noReminders: "No reminders", noExpenses: "No expenses yet",
  noMemory: "Nothing saved. Say: 'Remember that I ...'", noPdfs: "No PDFs yet",
  uploadPdf: "Upload PDF", uploaded: "uploaded. Ask me anything about it.",
  connectErr: "Could not connect to the backend.", none: "None",
  menu: "Menu", close: "Close", mic: "Voice input", stop: "Stop",
  openMenu: "Open menu", closeMenu: "Close menu", toggleSidebar: "Toggle sidebar",
  readAloud: "Read replies aloud", voiceMode: "Voice mode",
  listening: "Listening...", thinking: "Thinking...", speaking: "Speaking...", end: "End",
  deleteChat: "Delete chat", notSupported: "Voice is not supported in this browser.",
  permissionDenied: "Microphone permission denied.",
  noSpeech: "Didn't hear anything. Voice mode stopped.",
  chipFindFlights: "Find flights", chipFindHotels: "Find hotels",
  findFlightsExample: "Find flights from Karachi (KHI) to Dubai (DXB) on 2026-01-15, returning 2026-01-20",
  findHotelsExample: "Find hotels in Dubai from 2026-01-15 to 2026-01-20",
  travelFlightsTab: "Flights", travelHotelsTab: "Hotels",
  travelBudget: "Max budget", travelSort: "Sort",
  travelSortCheapest: "Cheapest", travelSortBestValue: "Best value",
  travelSortFastest: "Fastest", travelSortTopRated: "Top rated",
  travelNonstop: "Nonstop", travelStop: "stop", travelStops: "stops",
  travelPerNight: "per night", travelTotal: "total",
  travelViewBook: "View and book",
  travelNote: "Prices come from Google Travel and can change. Booking is completed on the partner website — Aivora does not book anything.",
  travelEmpty: "No options in this budget. Try raising the limit.",
  travelExpired: "Results expired, ask again to see fresh options.",
  sessionExpired: "Session expired, please sign in again.",
  theme: "Theme", themeLight: "Light", themeDark: "Dark", themeSystem: "System",
};

const LANGS = [
  { id: "auto", label: "Auto (detect)", name: "the same language the user writes in", rtl: false, speech: "" },
  { id: "en", label: "English", name: "English", rtl: false, speech: "en-US" },
  { id: "rur", label: "Roman Urdu", name: "Roman Urdu (Urdu written in English letters)", rtl: false, speech: "ur-PK" },
  { id: "ur", label: "اردو", name: "Urdu (Urdu script)", rtl: true, speech: "ur-PK" },
  { id: "ar", label: "العربية", name: "Arabic", rtl: true, speech: "ar-SA" },
  { id: "fa", label: "فارسی", name: "Persian", rtl: true, speech: "fa-IR" },
  { id: "he", label: "עברית", name: "Hebrew", rtl: true, speech: "he-IL" },
  { id: "hi", label: "हिन्दी", name: "Hindi", rtl: false, speech: "hi-IN" },
  { id: "bn", label: "বাংলা", name: "Bengali", rtl: false, speech: "bn-BD" },
  { id: "pa", label: "ਪੰਜਾਬੀ", name: "Punjabi", rtl: false, speech: "pa-IN" },
  { id: "ta", label: "தமிழ்", name: "Tamil", rtl: false, speech: "ta-IN" },
  { id: "te", label: "తెలుగు", name: "Telugu", rtl: false, speech: "te-IN" },
  { id: "tr", label: "Türkçe", name: "Turkish", rtl: false, speech: "tr-TR" },
  { id: "fr", label: "Français", name: "French", rtl: false, speech: "fr-FR" },
  { id: "es", label: "Español", name: "Spanish", rtl: false, speech: "es-ES" },
  { id: "de", label: "Deutsch", name: "German", rtl: false, speech: "de-DE" },
  { id: "it", label: "Italiano", name: "Italian", rtl: false, speech: "it-IT" },
  { id: "pt", label: "Português", name: "Portuguese", rtl: false, speech: "pt-PT" },
  { id: "nl", label: "Nederlands", name: "Dutch", rtl: false, speech: "nl-NL" },
  { id: "pl", label: "Polski", name: "Polish", rtl: false, speech: "pl-PL" },
  { id: "ru", label: "Русский", name: "Russian", rtl: false, speech: "ru-RU" },
  { id: "uk", label: "Українська", name: "Ukrainian", rtl: false, speech: "uk-UA" },
  { id: "zh", label: "中文", name: "Chinese (Simplified)", rtl: false, speech: "zh-CN" },
  { id: "ja", label: "日本語", name: "Japanese", rtl: false, speech: "ja-JP" },
  { id: "ko", label: "한국어", name: "Korean", rtl: false, speech: "ko-KR" },
  { id: "th", label: "ไทย", name: "Thai", rtl: false, speech: "th-TH" },
  { id: "vi", label: "Tiếng Việt", name: "Vietnamese", rtl: false, speech: "vi-VN" },
  { id: "id", label: "Bahasa Indonesia", name: "Indonesian", rtl: false, speech: "id-ID" },
  { id: "ms", label: "Bahasa Melayu", name: "Malay", rtl: false, speech: "ms-MY" },
  { id: "sw", label: "Kiswahili", name: "Swahili", rtl: false, speech: "sw-KE" },
];

const Empty = ({ t }: { t: string }) => <p className="py-6 text-center text-muted">{t}</p>;

// Stops at whitespace, quotes, angle brackets, and closing ) ] } 】 」 so a bracket or
// trailing punctuation right after a URL never gets swallowed into the href.
const URL_RE = /(https?:\/\/[^\s"'<>)\]}】」]+)/g;
function linkify(text: string) {
  // URL_RE has exactly one capturing group, so String.split alternates text, match, text, match, ...
  return text.split(URL_RE).map((part, i) => {
    if (i % 2 !== 1) return <span key={i}>{part}</span>;
    const trailing = part.match(/[.,;:!?]+$/)?.[0] ?? "";
    const url = trailing ? part.slice(0, part.length - trailing.length) : part;
    return (
      <span key={i}>
        <a href={url} target="_blank" rel="noopener noreferrer" className="underline break-all">{url}</a>
        {trailing}
      </span>
    );
  });
}

// Models sometimes wrap links/citations in full-width brackets, e.g. 【https://...】 or
// 【6†source】. Citation markers (brackets containing a † marker) are dropped entirely;
// any other bracket pair just loses its brackets, keeping the URL/text inside.
function cleanCitations(text: string): string {
  return text.replace(/【[^】]*†[^】]*】/g, "").replace(/[【】]/g, "");
}

const markdownComponents: Components = {
  a: ({ href, children, ...rest }) => (
    <a href={href} target="_blank" rel="noopener noreferrer" className="underline break-all" {...rest}>
      {children}
    </a>
  ),
  p: (props) => <p className="mb-1 last:mb-0" {...props} />,
  strong: (props) => <strong className="font-semibold" {...props} />,
  em: (props) => <em className="italic" {...props} />,
  ul: (props) => <ul className="ms-4 list-disc space-y-0.5" {...props} />,
  ol: (props) => <ol className="ms-4 list-decimal space-y-0.5" {...props} />,
  li: (props) => <li {...props} />,
  h1: (props) => <h1 className="mb-1 mt-1 text-base font-semibold" {...props} />,
  h2: (props) => <h2 className="mb-1 mt-1 text-base font-semibold" {...props} />,
  h3: (props) => <h3 className="mb-1 mt-1 text-sm font-semibold" {...props} />,
  h4: (props) => <h4 className="mb-1 mt-1 text-sm font-semibold" {...props} />,
  code: ({ children }) => {
    const text = String(children).replace(/\n$/, "");
    return text.includes("\n") ? (
      <code className="block overflow-x-auto rounded-lg bg-surface p-2 text-xs">{text}</code>
    ) : (
      <code className="rounded bg-surface px-1 py-0.5 text-xs">{children}</code>
    );
  },
  pre: ({ children }) => <>{children}</>,
  table: (props) => (
    <div className="my-1 overflow-x-auto rounded-lg border border-border">
      <table className="w-full border-collapse text-xs" {...props} />
    </div>
  ),
  thead: (props) => <thead className="bg-surface" {...props} />,
  th: (props) => <th className="border-b border-border px-2 py-1 text-start font-medium" {...props} />,
  td: (props) => <td className="border-b border-border px-2 py-1 align-top" {...props} />,
};

function AssistantMarkdown({ text }: { text: string }) {
  return (
    <div className="text-sm">
      <ReactMarkdown remarkPlugins={[remarkGfm]} skipHtml components={markdownComponents}>
        {cleanCitations(text)}
      </ReactMarkdown>
    </div>
  );
}

function formatMoney(value: number | null | undefined, currency: string): string {
  if (value === null || value === undefined) return "-";
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 0 }).format(value);
  } catch {
    return `${value} ${currency}`;
  }
}

function formatDuration(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined) return "-";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h}h ${m}m`;
}

const travelFocusRing = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent";

function FlightCard({ f, currency, t }: { f: FlightOption; currency: string; t: Record<string, string> }) {
  const stopsLabel = f.stops === 0 ? t.travelNonstop : `${f.stops} ${f.stops === 1 ? t.travelStop : t.travelStops}`;
  return (
    <div className="rounded-xl border border-border bg-background p-3 text-sm">
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium" dir="auto">{f.airline || "-"}</span>
        <span className="font-medium text-accent" dir="ltr">{formatMoney(f.price, currency)}</span>
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-muted" dir="ltr">
        <span>{f.departure_airport} {f.departure_time}</span>
        <span aria-hidden="true">&rarr;</span>
        <span>{f.arrival_airport} {f.arrival_time}</span>
      </div>
      <div className="mt-1 text-xs text-muted">
        {formatDuration(f.duration_minutes)} · {stopsLabel}
        {f.layover_cities.length > 0 && ` (${f.layover_cities.join(", ")})`}
      </div>
      {f.link && (
        <a href={f.link} target="_blank" rel="noopener noreferrer"
          className={`brand-gradient-bg mt-2 inline-block rounded-full px-3 py-1 text-xs font-medium text-white ${travelFocusRing}`}>
          {t.travelViewBook}
        </a>
      )}
    </div>
  );
}

function HotelCard({ h, currency, t }: { h: HotelOption; currency: string; t: Record<string, string> }) {
  return (
    <div className="flex gap-3 rounded-xl border border-border bg-background p-3 text-sm">
      {h.thumbnail && (
        // eslint-disable-next-line @next/next/no-img-element -- external hotel photos from arbitrary hosts; next/image needs a fixed domain allowlist
        <img src={h.thumbnail} alt="" loading="lazy" className="h-16 w-16 shrink-0 rounded-lg object-cover" />
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate font-medium" dir="auto">{h.name}</span>
          <span className="shrink-0 font-medium text-accent" dir="ltr">{formatMoney(h.price_per_night, currency)}</span>
        </div>
        <div className="text-xs text-muted" dir="auto">
          {[h.star_class ? `${h.star_class}★` : "", h.rating ? `${h.rating}/5` : "", h.area]
            .filter(Boolean).join(" · ")}
        </div>
        <div className="text-xs text-muted" dir="ltr">
          {formatMoney(h.price_per_night, currency)} {t.travelPerNight}
          {h.total_price != null && ` · ${formatMoney(h.total_price, currency)} ${t.travelTotal}`}
        </div>
        {h.link && (
          <a href={h.link} target="_blank" rel="noopener noreferrer"
            className={`brand-gradient-bg mt-2 inline-block rounded-full px-3 py-1 text-xs font-medium text-white ${travelFocusRing}`}>
            {t.travelViewBook}
          </a>
        )}
      </div>
    </div>
  );
}

function TravelResults({ travel, t }: { travel: Travel; t: Record<string, string> }) {
  const hasFlights = travel.flights.length > 0;
  const hasHotels = travel.hotels.length > 0;
  const [tab, setTab] = useState<"flights" | "hotels">(hasFlights ? "flights" : "hotels");
  const [sort, setSort] = useState("cheapest");

  const items: (FlightOption | HotelOption)[] = tab === "flights" ? travel.flights : travel.hotels;
  const priceOf = (it: FlightOption | HotelOption): number | null =>
    tab === "flights" ? (it as FlightOption).price : (it as HotelOption).price_per_night;
  const prices = items.map(priceOf).filter((p): p is number => p !== null && p !== undefined);
  const min = prices.length ? Math.min(...prices) : 0;
  const max = prices.length ? Math.max(...prices) : 0;
  const [budget, setBudget] = useState(max);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset the slider/sort synchronously so cards don't flash stale filtering on tab switch
    setBudget(max);
    setSort("cheapest");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset the slider/sort only when the active tab (and its price range) changes
  }, [tab]);

  const filtered = items.filter((it) => {
    const p = priceOf(it);
    return p === null || p === undefined || p <= budget;
  });

  const sorted = [...filtered].sort((a, b) => {
    if (tab === "flights") {
      const fa = a as FlightOption, fb = b as FlightOption;
      if (sort === "fastest") return (fa.duration_minutes ?? Infinity) - (fb.duration_minutes ?? Infinity);
      if (sort === "best") {
        const pd = (fa.price ?? Infinity) - (fb.price ?? Infinity);
        return pd !== 0 ? pd : (fa.duration_minutes ?? Infinity) - (fb.duration_minutes ?? Infinity);
      }
      return (fa.price ?? Infinity) - (fb.price ?? Infinity);
    }
    const ha = a as HotelOption, hb = b as HotelOption;
    if (sort === "toprated") return (hb.rating ?? 0) - (ha.rating ?? 0);
    if (sort === "best") {
      const rd = (hb.rating ?? 0) - (ha.rating ?? 0);
      return rd !== 0 ? rd : (ha.price_per_night ?? Infinity) - (hb.price_per_night ?? Infinity);
    }
    return (ha.price_per_night ?? Infinity) - (hb.price_per_night ?? Infinity);
  });

  const sortOptions = tab === "flights"
    ? [{ v: "cheapest", l: t.travelSortCheapest }, { v: "best", l: t.travelSortBestValue }, { v: "fastest", l: t.travelSortFastest }]
    : [{ v: "cheapest", l: t.travelSortCheapest }, { v: "best", l: t.travelSortBestValue }, { v: "toprated", l: t.travelSortTopRated }];

  return (
    <div className="mt-2 w-full max-w-[90%] space-y-3 rounded-2xl border border-border bg-panel p-3 text-sm sm:max-w-[85%]" dir="auto">
      {hasFlights && hasHotels && (
        <div className="flex gap-1">
          <button onClick={() => setTab("flights")}
            className={`rounded-full px-3 py-1 text-xs ${travelFocusRing} ${
              tab === "flights" ? "brand-gradient-bg text-white" : "bg-surface text-secondary"}`}>
            {t.travelFlightsTab}
          </button>
          <button onClick={() => setTab("hotels")}
            className={`rounded-full px-3 py-1 text-xs ${travelFocusRing} ${
              tab === "hotels" ? "brand-gradient-bg text-white" : "bg-surface text-secondary"}`}>
            {t.travelHotelsTab}
          </button>
        </div>
      )}

      {prices.length > 1 && (
        <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
          <label className="flex min-w-[160px] flex-1 items-center gap-2">
            <span className="shrink-0">{t.travelBudget}</span>
            <input type="range" min={min} max={max} step={Math.max(1, Math.round((max - min) / 20))}
              value={budget} onChange={(e) => setBudget(Number(e.target.value))}
              aria-label={t.travelBudget} className={`w-full accent-accent ${travelFocusRing}`} />
            <span className="shrink-0 text-secondary" dir="ltr">{formatMoney(budget, travel.currency)}</span>
          </label>
          <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label={t.travelSort}
            className={`rounded-full bg-surface px-2 py-1 text-xs text-secondary outline-none ${travelFocusRing}`}>
            {sortOptions.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
          </select>
        </div>
      )}

      {sorted.length === 0 ? (
        <Empty t={t.travelEmpty} />
      ) : (
        <div className="space-y-2">
          {tab === "flights"
            ? sorted.map((it, i) => <FlightCard key={i} f={it as FlightOption} currency={travel.currency} t={t} />)
            : sorted.map((it, i) => <HotelCard key={i} h={it as HotelOption} currency={travel.currency} t={t} />)}
        </div>
      )}
      <p className="text-xs text-muted">{t.travelNote}</p>
    </div>
  );
}

function ChatApp() {
  const { getToken, userId, isLoaded } = useAuth();
  const { signOut } = useClerk();
  const { resolvedTheme } = useTheme();
  const [langId, setLangId] = useState("auto");
  const lang = LANGS.find((l) => l.id === langId)!;
  const [T, setT] = useState<Record<string, string>>(EN);
  const [models, setModels] = useState<string[]>([]);
  const [model, setModel] = useState("");
  const [view, setView] = useState<View>("chat");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [chats, setChats] = useState<Chat[]>([]);
  const [currentChatId, setCurrentChatId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [s, setS] = useState<State | null>(null);
  const [city, setCity] = useState("");
  const [brief, setBrief] = useState<Brief | null>(null);
  const [briefLoading, setBriefLoading] = useState(false);
  const [alertText, setAlertText] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [tabletSidebarOpen, setTabletSidebarOpen] = useState(true);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [readAloud, setReadAloud] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState<"idle" | "listening" | "thinking" | "speaking" | "error">("idle");
  const [voiceLastUser, setVoiceLastUser] = useState("");
  const [voiceLastReply, setVoiceLastReply] = useState("");
  const [voiceError, setVoiceError] = useState("");
  // Clerk's <UserButton/> renders a host div on the server that never matches what
  // mounts on the client, so it's only rendered after mount (avoids a hydration
  // mismatch); a same-sized placeholder keeps the header from jumping before that.
  const [mounted, setMounted] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const chatIdRef = useRef<string | null>(null);
  const micRecRef = useRef<SpeechRecognitionLike | null>(null);
  const voiceRecRef = useRef<SpeechRecognitionLike | null>(null);
  const voiceActiveRef = useRef(false);
  const silentRoundsRef = useRef(0);
  // apiFetch reads the session-expired message through this ref (kept in sync below)
  // instead of depending on T directly - T is itself produced via an apiFetch call
  // (/translate), so depending on T would recreate apiFetch and retrigger that effect.
  const tRef = useRef(T);
  useEffect(() => { tRef.current = T; }, [T]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time "client has mounted" flag, required to avoid the Clerk UserButton hydration mismatch below
  useEffect(() => { setMounted(true); }, []);

  // Counts 401s in a row across any backend call; after a few in a row the
  // session is treated as unrecoverable and the user is signed out.
  const consecutive401Ref = useRef(0);

  // Sends every backend request with the signed-in user's Clerk token, so each
  // user only ever sees their own data. 401s mean the session expired.
  const apiFetch = useCallback(async (path: string, options: RequestInit = {}) => {
    const token = await getToken();
    const headers = new Headers(options.headers);
    if (token) headers.set("Authorization", `Bearer ${token}`);
    const res = await fetch(`${API}${path}`, { ...options, headers });
    if (res.status === 401) {
      setAlertText(tRef.current.sessionExpired);
      consecutive401Ref.current += 1;
      if (consecutive401Ref.current >= 3) {
        consecutive401Ref.current = 0;
        signOut({ redirectUrl: "/sign-in" }).catch(() => {});
      }
    } else {
      consecutive401Ref.current = 0;
    }
    return res;
  }, [getToken, signOut]);

  // Zaban badalne par poori app ka text translate hota hai
  useEffect(() => {
    if (langId === "auto" || langId === "en") { setT(EN); return; }
    let cancel = false;
    apiFetch("/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ language: lang.name, strings: EN }),
    })
      .then((r) => r.json())
      .then((out) => { if (!cancel) setT({ ...EN, ...out }); })
      .catch(() => { if (!cancel) setT(EN); });
    return () => { cancel = true; };
  }, [langId, lang.name, apiFetch]);

  // Load saved chats and the last open chat after mount (avoids hydration mismatch).
  // Keys are per-user so two accounts on the same browser never share chats/city.
  useEffect(() => {
    if (!isLoaded || !userId) return;
    try {
      const raw = localStorage.getItem(`lumo_chats_${userId}`);
      const loaded: Chat[] = raw ? JSON.parse(raw) : [];
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time localStorage read after mount, required to avoid a hydration mismatch
      setChats(loaded);
      const lastId = localStorage.getItem(`lumo_last_chat_id_${userId}`);
      const found = lastId ? loaded.find((c) => c.id === lastId) : undefined;
      if (found) {
        chatIdRef.current = found.id;
        setCurrentChatId(found.id);
        setMessages(hydrateMessages(found.messages));
      }
    } catch {
      // ignore corrupted/unavailable storage
    }
    try {
      const savedCity = localStorage.getItem(`lumo_city_${userId}`);
      if (savedCity) setCity(savedCity);
    } catch {
      // ignore corrupted/unavailable storage
    }
    setSpeechSupported(!!getRecognitionCtor());
  }, [isLoaded, userId]);

  function updateCity(value: string) {
    setCity(value);
    if (!userId) return;
    try { localStorage.setItem(`lumo_city_${userId}`, value); } catch {}
  }

  function greeting(): string {
    const h = new Date().getHours();
    if (h < 12) return T.greetMorning;
    if (h < 18) return T.greetAfternoon;
    return T.greetEvening;
  }

  useEffect(() => {
    if (view !== "today") return;
    let cancel = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- flips synchronously so the card shows a loading state immediately
    setBriefLoading(true);
    const params = new URLSearchParams({ language: lang.name });
    if (city) params.set("city", city);
    apiFetch(`/brief?${params.toString()}`)
      .then((r) => r.json())
      .then((data: Brief) => { if (!cancel) setBrief(data); })
      .catch(() => { if (!cancel) setBrief(null); })
      .finally(() => { if (!cancel) setBriefLoading(false); });
    return () => { cancel = true; };
  }, [view, city, lang.name, apiFetch]);

  const refresh = useCallback(async () => {
    try {
      const res = await apiFetch("/state");
      const body: unknown = await res.json().catch(() => null);
      // An error body (e.g. a 401's {"detail": "..."}) is never shaped like a
      // State, so it's never adopted - that's what used to crash the page.
      if (!res.ok || !isValidState(body)) {
        setS((prev) => prev ?? EMPTY_STATE);
        return;
      }
      setS(body);
      for (const r of body.reminders) {
        if (r.due <= body.now) {
          setAlertText(`⏰ ${r.text}`);
          if ("Notification" in window && Notification.permission === "granted")
            new Notification("Reminder", { body: r.text });
          await apiFetch(`/reminders/${r.id}/done`, { method: "POST" });
        }
      }
    } catch {
      setS((prev) => prev ?? EMPTY_STATE);
    }
  }, [apiFetch]);

  useEffect(() => {
    fetch(`${API}/models`).then((r) => r.json()).then((m) => {
      const names = Object.keys(m);
      setModels(names);
      setModel(names[0]);
    });
    if ("Notification" in window) Notification.requestPermission();
    refresh();
    const t = setInterval(refresh, 15000);
    return () => clearInterval(t);
  }, [refresh]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, busy]);

  // Close the mobile drawer on Escape.
  useEffect(() => {
    if (!drawerOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setDrawerOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  // Lock body scroll while the mobile drawer is open.
  useEffect(() => {
    if (!drawerOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [drawerOpen]);

  // Close voice mode on Escape.
  useEffect(() => {
    if (!voiceOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") endVoiceMode();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- endVoiceMode is recreated each render; only voiceOpen should retrigger this
  }, [voiceOpen]);

  function speechLang(): string {
    if (langId === "auto") return typeof navigator !== "undefined" ? navigator.language : "en-US";
    return lang.speech;
  }

  function stripMarkdown(text: string): string {
    return cleanCitations(text)
      .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/https?:\/\/\S+/g, "")
      .replace(/[*#`_]/g, "")
      .trim();
  }

  function speakAsync(text: string): Promise<void> {
    return new Promise((resolve) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) { resolve(); return; }
      const clean = stripMarkdown(text);
      if (!clean) { resolve(); return; }
      window.speechSynthesis.cancel();
      const utt = new SpeechSynthesisUtterance(clean);
      utt.lang = speechLang();
      utt.onstart = () => setSpeaking(true);
      utt.onend = () => { setSpeaking(false); resolve(); };
      utt.onerror = () => { setSpeaking(false); resolve(); };
      window.speechSynthesis.speak(utt);
    });
  }

  function speak(text: string) {
    speakAsync(text).catch(() => {});
  }

  function stopSpeaking() {
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    setSpeaking(false);
  }

  function saveCurrentChat(msgs: Msg[]) {
    if (!msgs.length || !userId) return;
    let id = chatIdRef.current;
    if (!id) {
      id = newId();
      chatIdRef.current = id;
      setCurrentChatId(id);
    }
    const title = (msgs.find((m) => m.role === "user")?.content ?? "New chat").slice(0, 32);
    // Only text + a flag persist to localStorage; full flight/hotel lists are session-only.
    const stored: StoredMsg[] = msgs.map((m) => ({
      role: m.role, content: m.content, travelExpired: m.travelExpired || !!m.travel,
    }));
    const updated: Chat = { id, title, messages: stored, updatedAt: Date.now() };
    const idx = chats.findIndex((c) => c.id === id);
    const nextChats = idx >= 0 ? chats.map((c) => (c.id === id ? updated : c)) : [updated, ...chats];
    setChats(nextChats);
    try {
      localStorage.setItem(`lumo_chats_${userId}`, JSON.stringify(nextChats));
      localStorage.setItem(`lumo_last_chat_id_${userId}`, id);
    } catch {}
  }

  async function send(text?: string): Promise<string> {
    const content = (text ?? input).trim();
    if (!content || busy) return "";
    const next: Msg[] = [...messages, { role: "user", content }];
    setMessages(next);
    if (text === undefined) setInput("");
    setBusy(true);
    let reply = "";
    let travel: Travel | undefined;
    let failed = false;
    try {
      const res = await apiFetch("/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model, language: lang.name,
          messages: next.map(({ role, content: c }) => ({ role, content: c })),
        }),
      });
      const data = await res.json();
      reply = data.reply ?? "";
      travel = data.travel;
    } catch {
      reply = T.connectErr;
      failed = true;
    }
    const final: Msg[] = [...next, { role: "assistant", content: reply, travel }];
    setMessages(final);
    setBusy(false);
    refresh();
    saveCurrentChat(final);
    if (readAloud && !failed) speak(reply);
    if (failed) throw new Error(reply);
    return reply;
  }

  async function upload(f: File) {
    const fd = new FormData();
    fd.append("file", f);
    await apiFetch("/upload", { method: "POST", body: fd });
    setView("chat");
    const final: Msg[] = [...messages, { role: "assistant", content: `"${f.name}" ${T.uploaded}` }];
    setMessages(final);
    saveCurrentChat(final);
    refresh();
  }

  function newChat() {
    stopSpeaking();
    if (listening) micRecRef.current?.stop();
    setMessages([]);
    chatIdRef.current = null;
    setCurrentChatId(null);
    setInput("");
    setView("chat");
    setDrawerOpen(false);
    if (!userId) return;
    try { localStorage.removeItem(`lumo_last_chat_id_${userId}`); } catch {}
  }

  function openChat(id: string) {
    const target = chats.find((c) => c.id === id);
    if (!target) return;
    stopSpeaking();
    if (listening) micRecRef.current?.stop();
    chatIdRef.current = target.id;
    setCurrentChatId(target.id);
    setMessages(hydrateMessages(target.messages));
    setInput("");
    setView("chat");
    setDrawerOpen(false);
    if (!userId) return;
    try { localStorage.setItem(`lumo_last_chat_id_${userId}`, target.id); } catch {}
  }

  function deleteChat(id: string) {
    const nextChats = chats.filter((c) => c.id !== id);
    setChats(nextChats);
    if (userId) {
      try { localStorage.setItem(`lumo_chats_${userId}`, JSON.stringify(nextChats)); } catch {}
    }
    if (chatIdRef.current === id) {
      chatIdRef.current = null;
      setCurrentChatId(null);
      setMessages([]);
      if (userId) {
        try { localStorage.removeItem(`lumo_last_chat_id_${userId}`); } catch {}
      }
    }
  }

  function toggleMic() {
    if (listening) {
      micRecRef.current?.stop();
      return;
    }
    const Ctor = getRecognitionCtor();
    if (!Ctor) return;
    const rec = new Ctor();
    rec.lang = speechLang();
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (e) => {
      let text = "";
      for (let i = 0; i < e.results.length; i++) text += e.results[i][0].transcript;
      setInput(text);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    micRecRef.current = rec;
    rec.start();
    setListening(true);
  }

  function startVoiceMode() {
    setVoiceError("");
    setVoiceLastUser("");
    setVoiceLastReply("");
    silentRoundsRef.current = 0;
    if (listening) micRecRef.current?.stop();
    voiceActiveRef.current = true;
    setVoiceOpen(true);
    voiceListenLoop();
  }

  function endVoiceMode() {
    voiceActiveRef.current = false;
    voiceRecRef.current?.stop();
    stopSpeaking();
    setVoiceOpen(false);
    setVoiceStatus("idle");
  }

  function voiceListenLoop() {
    if (!voiceActiveRef.current) return;
    const Ctor = getRecognitionCtor();
    if (!Ctor) {
      setVoiceStatus("error");
      setVoiceError(T.notSupported);
      voiceActiveRef.current = false;
      return;
    }
    setVoiceStatus("listening");
    const rec = new Ctor();
    rec.lang = speechLang();
    rec.continuous = false;
    rec.interimResults = false;
    let finalText = "";
    rec.onresult = (e) => {
      let text = "";
      for (let i = 0; i < e.results.length; i++) text += e.results[i][0].transcript;
      finalText = text;
    };
    rec.onerror = (e) => {
      if (!voiceActiveRef.current) return;
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        setVoiceStatus("error");
        setVoiceError(T.permissionDenied);
        voiceActiveRef.current = false;
        return;
      }
      if (e.error === "no-speech") {
        silentRoundsRef.current += 1;
        if (silentRoundsRef.current >= 3) {
          setVoiceStatus("error");
          setVoiceError(T.noSpeech);
          voiceActiveRef.current = false;
          return;
        }
        return; // onend will fire next and restart the loop
      }
      setVoiceStatus("error");
      voiceActiveRef.current = false;
    };
    rec.onend = async () => {
      if (!voiceActiveRef.current) return;
      const text = finalText.trim();
      if (!text) {
        voiceListenLoop();
        return;
      }
      silentRoundsRef.current = 0;
      setVoiceLastUser(text);
      setVoiceStatus("thinking");
      try {
        const reply = await send(text);
        if (!voiceActiveRef.current) return;
        setVoiceLastReply(reply);
        setVoiceStatus("speaking");
        await speakAsync(reply);
        if (!voiceActiveRef.current) return;
        voiceListenLoop();
      } catch (err) {
        if (!voiceActiveRef.current) return;
        setVoiceStatus("error");
        setVoiceError(err instanceof Error ? err.message : T.connectErr);
        voiceActiveRef.current = false;
      }
    };
    voiceRecRef.current = rec;
    try {
      rec.start();
    } catch {
      setVoiceStatus("error");
      voiceActiveRef.current = false;
    }
  }

  const nav: { id: View; label: string; count?: number }[] = [
    { id: "chat", label: T.chat },
    { id: "today", label: T.today },
    { id: "todo", label: T.todo, count: s?.todos?.filter((t) => !t.done).length ?? 0 },
    { id: "reminders", label: T.reminders, count: s?.reminders?.length ?? 0 },
    { id: "expenses", label: T.expenses },
    { id: "memory", label: T.memory, count: s?.memories?.length ?? 0 },
    { id: "docs", label: T.pdfs, count: s?.docs?.length ?? 0 },
  ];

  const chips = [
    { label: T.chipTask, text: "Add a task: " },
    { label: T.chipReminder, text: "Remind me " },
    { label: T.chipExpense, text: "I spent " },
    { label: T.chipPdf, text: "From my PDF: " },
    { label: T.chipFindFlights, text: T.findFlightsExample },
    { label: T.chipFindHotels, text: T.findHotelsExample },
  ];

  const welcome = view === "chat" && messages.length === 0;
  const focusRing = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent";

  const inputBox = (
    <div className="w-full rounded-2xl border border-border bg-panel p-3 elevated-sm focus-within:border-accent">
      <textarea
        value={input}
        dir="auto"
        rows={welcome ? 3 : 1}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send().catch(() => {}); }
        }}
        placeholder={T.placeholder}
        className="w-full resize-none bg-transparent text-sm outline-none placeholder:text-muted"
      />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <div className="flex flex-1 flex-wrap gap-2 overflow-x-auto">
          {chips.map((c) => (
            <button key={c.label} onClick={() => setInput(c.text)}
              className={`whitespace-nowrap rounded-full bg-surface px-3 py-1 text-xs text-secondary hover:bg-surface-hover ${focusRing}`}>
              {c.label}
            </button>
          ))}
        </div>
        <div className="ms-auto flex items-center gap-2">
          {speechSupported && (
            <button aria-label={listening ? T.stop : T.mic} onClick={toggleMic}
              className={`relative flex h-11 w-11 items-center justify-center rounded-full text-sm ${focusRing} ${
                listening ? "bg-danger text-white" : "bg-surface text-secondary hover:bg-surface-hover"}`}>
              <span aria-hidden="true">🎤</span>
              {listening && <span className="absolute -end-0.5 -top-0.5 h-2 w-2 animate-pulse rounded-full bg-white" />}
            </button>
          )}
          <button onClick={() => send().catch(() => {})} disabled={busy || !input.trim()} aria-label={T.send}
            className={`brand-gradient-bg h-11 rounded-full px-5 text-sm font-medium text-white disabled:opacity-40 ${focusRing}`}>
            {T.send}
          </button>
        </div>
      </div>
    </div>
  );

  const card = "rounded-xl border border-border bg-panel p-4 elevated-sm";
  // Safe fallbacks so the list views below never call .length/.map on undefined,
  // even if s somehow held something other than a full State (it shouldn't - see refresh()).
  const todos = s?.todos ?? [];
  const reminders = s?.reminders ?? [];
  const expenses = s?.expenses ?? [];
  const memories = s?.memories ?? [];
  const docs = s?.docs ?? [];
  const sortedChats = [...chats].sort((a, b) => b.updatedAt - a.updatedAt);
  const filteredChats = sortedChats.filter((c) => c.title.toLowerCase().includes(search.toLowerCase()));

  function renderSidebar(inDrawer: boolean) {
    return (
      <>
        {inDrawer ? (
          <div className="mb-1 flex items-center justify-between">
            <span className="flex items-center gap-2 px-2 text-base font-semibold text-foreground">
              <Image src={logoMark} alt="Aivora AI" width={24} height={24} className="rounded-md ring-1 ring-border dark:ring-0" />
              {T.brand}
            </span>
            <button aria-label={T.closeMenu} onClick={() => setDrawerOpen(false)}
              className={`flex h-9 w-9 items-center justify-center rounded-full p-1.5 text-secondary hover:bg-surface ${focusRing}`}>
              ✕
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2 px-2 pb-3 text-base font-semibold text-foreground">
            <Image src={logoMark} alt="Aivora AI" width={24} height={24} className="rounded-md ring-1 ring-border dark:ring-0" />
            {T.brand}
          </div>
        )}
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={T.search} dir="auto"
          className={`mb-2 rounded-lg bg-surface px-3 py-1.5 text-sm outline-none placeholder:text-muted ${focusRing}`} />
        <button onClick={newChat}
          className={`mb-1 rounded-lg border border-border px-3 py-1.5 text-start text-sm hover:bg-surface ${focusRing}`}>
          + {T.newChat}
        </button>
        {nav.map((n) => (
          <button key={n.id} onClick={() => { setView(n.id); setDrawerOpen(false); }}
            className={`relative flex items-center justify-between rounded-lg px-3 py-1.5 text-sm ${focusRing} ${
              view === n.id ? "bg-surface-hover font-medium text-foreground" : "text-secondary hover:bg-surface"}`}>
            {view === n.id && <span aria-hidden="true" className="brand-gradient-bg absolute inset-y-1 start-0 w-1 rounded-full" />}
            <span>{n.label}</span>
            {!!n.count && <span className="brand-gradient-bg rounded-full px-2 text-xs text-white">{n.count}</span>}
          </button>
        ))}
        <div className="px-3 pt-4 text-xs text-muted">{T.history}</div>
        <div className="min-h-0 flex-1 space-y-0.5 overflow-y-auto">
          {filteredChats.map((c) => (
            <div key={c.id} className={`group flex items-center gap-1 rounded-lg ${
              c.id === currentChatId ? "bg-surface" : "hover:bg-surface"}`}>
              <button onClick={() => openChat(c.id)} dir="auto"
                className={`block flex-1 truncate rounded-lg px-3 py-1 text-start text-sm text-secondary ${focusRing}`}>
                {c.title}
              </button>
              <button aria-label={T.deleteChat} onClick={() => deleteChat(c.id)}
                className={`me-1 shrink-0 rounded px-1 text-xs text-muted opacity-0 hover:text-danger group-hover:opacity-100 focus-visible:opacity-100 ${focusRing}`}>
                ✕
              </button>
            </div>
          ))}
        </div>
        <div className="mt-1 flex items-center justify-between gap-2 border-t border-border px-2 pt-2">
          <span className="text-xs text-muted">{T.theme}</span>
          <ThemeToggle labels={{ theme: T.theme, light: T.themeLight, dark: T.themeDark, system: T.themeSystem }} />
        </div>
      </>
    );
  }

  const userButton = mounted ? (
    <UserButton
      appearance={{
        variables: resolvedTheme === "dark"
          ? { colorPrimary: "#3B82F6", colorBackground: "#121936", colorForeground: "#EEF0FF" }
          : { colorPrimary: "#3B82F6", colorBackground: "#ffffff", colorForeground: "#0F1535" },
        elements: { rootBox: "shrink-0", userButtonAvatarBox: "h-8 w-8" },
      }}
    />
  ) : (
    <div aria-hidden="true" className="h-8 w-8 shrink-0 rounded-full bg-surface" />
  );

  return (
    <div dir={lang.rtl ? "rtl" : "ltr"}
      className="flex h-dvh flex-col gap-2 bg-background p-2 text-foreground sm:flex-row">
      {/* Phone top bar: hamburger + brand + user menu */}
      <div className="flex shrink-0 items-center gap-2 sm:hidden">
        <button aria-label={T.openMenu} onClick={() => setDrawerOpen(true)}
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface text-base ${focusRing}`}>
          <span aria-hidden="true">☰</span>
        </button>
        <span className="flex flex-1 items-center gap-2 truncate text-base font-semibold text-foreground">
          <Image src={logoMark} alt="Aivora AI" width={28} height={28} className="rounded-md ring-1 ring-border dark:ring-0" />
          {T.brand}
        </span>
        {userButton}
      </div>

      {/* Mobile drawer */}
      <div className={`fixed inset-0 z-40 sm:hidden ${drawerOpen ? "" : "pointer-events-none"}`} aria-hidden={!drawerOpen}>
        <div
          className={`absolute inset-0 bg-[var(--overlay)] transition-opacity duration-200 ${drawerOpen ? "opacity-100" : "opacity-0"}`}
          onClick={() => setDrawerOpen(false)}
        />
        <div role="dialog" aria-modal="true" aria-label={T.menu}
          className={`absolute inset-y-0 start-0 flex w-[260px] max-w-[80%] flex-col gap-1 border-e border-border bg-panel p-3 elevated-xl transition-transform duration-200 ${
            drawerOpen ? "translate-x-0" : lang.rtl ? "translate-x-full" : "-translate-x-full"}`}>
          {renderSidebar(true)}
        </div>
      </div>

      {/* Sidebar: narrower + collapsible on tablet, fixed on laptop */}
      <aside className={`hidden min-h-0 shrink-0 flex-col gap-1 overflow-hidden rounded-2xl border border-border bg-panel p-3 elevated-sm transition-all duration-200 sm:flex lg:w-[230px] lg:p-3 ${
        tabletSidebarOpen ? "sm:w-[200px]" : "sm:w-0 sm:p-0"}`}>
        {renderSidebar(false)}
      </aside>

      {/* Main */}
      <main className="flex min-h-0 flex-1 flex-col rounded-2xl border border-border bg-panel p-3 elevated-sm sm:p-4">
        <header className="flex flex-wrap items-center gap-2 pb-2">
          <button aria-label={T.toggleSidebar} onClick={() => setTabletSidebarOpen((v) => !v)}
            className={`hidden h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface text-sm sm:inline-flex lg:hidden ${focusRing}`}>
            <span aria-hidden="true">☰</span>
          </button>
          <select value={model} onChange={(e) => setModel(e.target.value)} aria-label="Model"
            className="rounded-full bg-surface px-3 py-1 text-sm text-foreground outline-none">
            {models.map((m) => <option key={m}>{m}</option>)}
          </select>
          <select value={langId} onChange={(e) => setLangId(e.target.value)} aria-label="Language"
            className="rounded-full bg-surface px-3 py-1 text-sm text-foreground outline-none">
            {LANGS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
          </select>
          <div className="ms-auto flex items-center gap-2">
            <button aria-label={T.readAloud} aria-pressed={readAloud} onClick={() => setReadAloud((v) => !v)}
              className={`rounded-full p-2 text-sm ${focusRing} ${
                readAloud ? "brand-gradient-bg text-white" : "bg-surface text-secondary hover:bg-surface-hover"}`}>
              <span aria-hidden="true">🔊</span>
            </button>
            {speaking && (
              <button aria-label={T.stop} onClick={stopSpeaking}
                className={`rounded-full bg-surface p-2 text-sm text-secondary hover:bg-surface-hover ${focusRing}`}>
                <span aria-hidden="true">⏹</span>
              </button>
            )}
            {speechSupported && (
              <button aria-label={T.voiceMode} onClick={startVoiceMode}
                className={`rounded-full bg-surface p-2 text-sm text-secondary hover:bg-surface-hover ${focusRing}`}>
                <span aria-hidden="true">🎙️</span>
              </button>
            )}
            <div className="hidden sm:block">{userButton}</div>
          </div>
        </header>

        {alertText && (
          <div className="mb-2 flex justify-between rounded-lg bg-[var(--warning-bg)] px-3 py-2 text-sm text-[var(--warning-fg)]">
            {alertText}
            <button onClick={() => setAlertText("")} aria-label="Close">x</button>
          </div>
        )}

        {welcome && (
          <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-4 overflow-y-auto">
            <span className="logo-glow relative isolate inline-block">
              <Image src={logoMark} alt="Aivora AI" width={56} height={56} className="rounded-2xl ring-1 ring-border dark:ring-0" />
            </span>
            <h1 className="text-center text-2xl font-medium sm:text-3xl">
              {T.welcome1} <span className="text-accent">{T.welcome2}</span>
            </h1>
            <p className="max-w-md text-center text-sm text-muted">{T.sub}</p>
            {inputBox}
            <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-3">
              <div className={card}>
                <div className="text-xs text-muted">{T.statTasks}</div>
                <div className="mt-1 text-xl font-medium">{s?.todos?.filter((t) => !t.done).length ?? 0}</div>
              </div>
              <div className={card}>
                <div className="text-xs text-muted">{T.statNext}</div>
                <div className="mt-1 text-xl font-medium" dir="ltr">{s?.reminders?.[0]?.due.slice(5) ?? "-"}</div>
              </div>
              <div className={card}>
                <div className="text-xs text-muted">{T.statSpent}</div>
                <div className="mt-1 text-xl font-medium">{s?.total ?? 0}</div>
              </div>
            </div>
          </div>
        )}

        {view === "chat" && !welcome && (
          <>
            <div className="mx-auto w-full max-w-2xl flex-1 space-y-3 overflow-y-auto py-2">
              {messages.map((m, i) => (
                <div key={i}>
                  <div dir="auto" className={`max-w-[90%] rounded-2xl px-4 py-2 text-sm sm:max-w-[85%] ${
                    m.role === "user"
                      ? "brand-gradient-bg ms-auto whitespace-pre-wrap text-white"
                      : "border border-border bg-panel"}`}>
                    {m.role === "user" ? linkify(m.content) : <AssistantMarkdown text={m.content} />}
                  </div>
                  {m.travel && <TravelResults travel={m.travel} t={T} />}
                  {!m.travel && m.travelExpired && (
                    <p className="mt-1 text-xs text-muted">{T.travelExpired}</p>
                  )}
                </div>
              ))}
              {busy && <div className="w-fit rounded-2xl border border-border bg-panel px-4 py-2 text-sm">…</div>}
              <div ref={endRef} />
            </div>
            <div className="mx-auto w-full max-w-2xl pt-2 pb-[max(0.25rem,env(safe-area-inset-bottom))]">{inputBox}</div>
          </>
        )}

        {view === "today" && (
          <div className="mx-auto w-full max-w-2xl space-y-3 overflow-y-auto">
            <div>
              <h2 className="text-xl font-medium">
                {greeting()}, <span className="text-accent">{T.brand}</span>
              </h2>
              <p className="text-sm text-muted">
                {new Date().toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
              </p>
            </div>

            <input value={city} onChange={(e) => updateCity(e.target.value)} placeholder={T.cityPlaceholder} dir="auto"
              className={`w-full rounded-lg bg-surface px-3 py-2 text-sm outline-none placeholder:text-muted ${focusRing}`} />

            <div className={card}>
              <h3 className="mb-2 text-sm font-medium text-muted">{T.weatherTitle}</h3>
              {!city ? (
                <Empty t={T.noCity} />
              ) : briefLoading && !brief ? (
                <Empty t={T.loadingBrief} />
              ) : brief?.weather ? (
                <div>
                  <div className="flex items-baseline gap-2" dir="ltr">
                    <span className="text-3xl font-medium">{Math.round(brief.weather.temperature)}°C</span>
                    <span className="text-sm text-muted">{brief.weather.condition}</span>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                    {brief.weather.forecast.map((f) => (
                      <div key={f.date} className="rounded-lg bg-surface p-2 text-center" dir="ltr">
                        <div>{f.date.slice(5)}</div>
                        <div className="text-muted">{f.condition}</div>
                        <div>{Math.round(f.min)}° / {Math.round(f.max)}°</div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <Empty t={T.weatherUnavailable} />
              )}
            </div>

            <div className={card}>
              <h3 className="mb-2 text-sm font-medium text-muted">{T.tasksTitle}</h3>
              {!brief ? <Empty t={T.loadingBrief} /> : brief.todos.length ? (
                <div className="space-y-2">
                  {brief.todos.map((t) => (
                    <div key={t.id} className="flex items-center gap-3 text-sm">
                      <input type="checkbox" checked={!!t.done}
                        onChange={() => apiFetch(`/todos/${t.id}/toggle`, { method: "POST" }).then(refresh)} />
                      <span dir="auto" className="flex-1">{t.text}</span>
                    </div>
                  ))}
                </div>
              ) : <Empty t={T.noTodos} />}
            </div>

            <div className={card}>
              <h3 className="mb-2 text-sm font-medium text-muted">{T.reminders}</h3>
              {!brief ? <Empty t={T.loadingBrief} /> : brief.reminders.length ? (
                <div className="space-y-2">
                  {brief.reminders.map((r) => (
                    <div key={r.id} className="flex items-center gap-3 text-sm">
                      <span dir="auto" className="flex-1">{r.text}</span>
                      <span className="text-accent" dir="ltr">{r.due}</span>
                    </div>
                  ))}
                </div>
              ) : <Empty t={T.noReminders} />}
            </div>

            <div className={card}>
              <h3 className="mb-2 text-sm font-medium text-muted">{T.expenses}</h3>
              {!brief ? <Empty t={T.loadingBrief} /> : (
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <div className="text-xs text-muted">{T.spendingToday}</div>
                    <div className="text-lg font-medium">{brief.expenses.today}</div>
                  </div>
                  <div>
                    <div className="text-xs text-muted">{T.spendingMonth}</div>
                    <div className="text-lg font-medium">{brief.expenses.month}</div>
                  </div>
                </div>
              )}
            </div>

            <div className={card}>
              <h3 className="mb-2 text-sm font-medium text-muted">{T.newsTitle}</h3>
              {!brief ? <Empty t={T.loadingBrief} /> : brief.news.length ? (
                <div className="space-y-2">
                  {brief.news.map((n, i) => (
                    <a key={i} href={n.url} target="_blank" rel="noopener noreferrer" dir="auto"
                      className="block truncate text-sm text-accent hover:underline">
                      {n.title}
                    </a>
                  ))}
                </div>
              ) : <Empty t={T.noNews} />}
            </div>
          </div>
        )}

        {view === "todo" && (
          <div className="mx-auto w-full max-w-2xl space-y-2 overflow-y-auto">
            <h2 className="pb-2 text-xl font-medium">{T.todo}</h2>
            {todos.length ? todos.map((t) => (
              <div key={t.id} className={`${card} flex items-center gap-3 text-sm`}>
                <input type="checkbox" checked={!!t.done}
                  onChange={() => apiFetch(`/todos/${t.id}/toggle`, { method: "POST" }).then(refresh)} />
                <span dir="auto" className={`min-w-0 flex-1 break-words ${t.done ? "text-muted line-through" : ""}`}>{t.text}</span>
                <button aria-label="Delete" className="text-muted hover:text-danger"
                  onClick={() => apiFetch(`/todos/${t.id}`, { method: "DELETE" }).then(refresh)}>✕</button>
              </div>
            )) : <Empty t={T.noTodos} />}
          </div>
          )}

        {view === "reminders" &&  (
          <div className="mx-auto w-full max-w-2xl space-y-2 overflow-y-auto">
            <h2 className="pb-2 text-xl font-medium">{T.reminders}</h2>
            {reminders.length ? reminders.map((r) => (
              <div key={r.id} className={`${card} flex flex-wrap items-center gap-3 text-sm`}>
                <span dir="auto" className="min-w-0 flex-1 break-words">{r.text}</span>
                <span className="shrink-0 text-accent" dir="ltr">{r.due}</span>
                <button aria-label="Delete" className="text-muted hover:text-danger"
                  onClick={() => apiFetch(`/reminders/${r.id}`, { method: "DELETE" }).then(refresh)}>✕</button>
              </div>
            )) : <Empty t={T.noReminders} />}
          </div>
        )}

        {view === "expenses" &&(
          <div className="mx-auto w-full max-w-2xl space-y-2 overflow-y-auto">
            <h2 className="pb-2 text-xl font-medium">
              {T.expenses}: <span className="text-accent">{s?.total ?? 0}</span>
            </h2>
            {expenses.length ? expenses.map((e) => (
              <div key={e.id} className={`${card} flex items-center gap-3 text-sm`}>
                <span dir="auto" className="min-w-0 flex-1 break-words">{e.category}{e.note ? ` · ${e.note}` : ""}</span>
                <span className="shrink-0">{e.amount}</span>
                <button aria-label="Delete" className="text-muted hover:text-danger"
                  onClick={() => apiFetch(`/expenses/${e.id}`, { method: "DELETE" }).then(refresh)}>✕</button>
              </div>
            )) : <Empty t={T.noExpenses} />}
          </div>
        )}
        {view === "memory" && (
          <div className="mx-auto w-full max-w-2xl space-y-2 overflow-y-auto">
            <h2 className="pb-2 text-xl font-medium">{T.memory}</h2>
            {memories.length ? memories.map((m) => (
              <div key={m.id} className={`${card} flex justify-between gap-3 text-sm`}>
                <span dir="auto" className="min-w-0 flex-1 break-words">{m.text}</span>
                <button aria-label="Delete" className="shrink-0 text-muted hover:text-foreground"
                  onClick={() => apiFetch(`/memories/${m.id}`, { method: "DELETE" }).then(refresh)}>x</button>
              </div>
            )) : <Empty t={T.noMemory} />}
          </div>
        )}

        {view === "docs" && (
          <div className="mx-auto w-full max-w-2xl space-y-2 overflow-y-auto">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
              <h2 className="text-xl font-medium">{T.pdfs}</h2>
              <label className="brand-gradient-bg cursor-pointer rounded-full px-4 py-1.5 text-sm font-medium text-white">
                {T.uploadPdf}
                <input type="file" accept="application/pdf" hidden
                  onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
              </label>
            </div>
            {docs.length ? docs.map((d) => <div key={d} className={`${card} break-words text-sm`}>{d}</div>)
              : <Empty t={T.noPdfs} />}
          </div>
        )}
      </main>

      {/* Hands-free voice mode */}
      {voiceOpen && (
        <div role="dialog" aria-modal="true" aria-label={T.voiceMode}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-background/95 p-6 text-center">
          <div className={`flex h-40 w-40 items-center justify-center rounded-full border border-border bg-panel elevated-sm ${
            voiceStatus === "listening" ? "voice-orb-listening"
              : voiceStatus === "thinking" ? "voice-orb-thinking"
              : voiceStatus === "speaking" ? "voice-orb-speaking" : ""}`}>
            <div className="brand-gradient-bg h-24 w-24 rounded-full" />
          </div>
          <p className="text-sm text-muted">
            {voiceStatus === "listening" ? T.listening
              : voiceStatus === "thinking" ? T.thinking
              : voiceStatus === "speaking" ? T.speaking
              : voiceError || T.voiceMode}
          </p>
          {voiceLastUser && <p dir="auto" className="max-w-md text-sm text-secondary">{voiceLastUser}</p>}
          {voiceLastReply && <p dir="auto" className="max-w-md text-sm text-accent">{voiceLastReply}</p>}
          <button onClick={endVoiceMode} aria-label={T.end}
            className={`rounded-full bg-surface px-6 py-2 text-sm text-secondary hover:bg-surface-hover ${focusRing}`}>
            {T.end}
          </button>
        </div>
      )}
    </div>
  );
}

export default function Page() {
  return (
    <>
      <Show when="signed-in">
        <ChatApp />
      </Show>
      <Show when="signed-out">
        <LandingPage />
      </Show>
    </>
  );
}
