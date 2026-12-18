"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";

type ThemeLabels = { theme: string; light: string; dark: string; system: string };

const EN_LABELS: ThemeLabels = { theme: "Theme", light: "Light", dark: "Dark", system: "System" };

const SunIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M2 12h2M20 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4" />
  </svg>
);
const MoonIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5Z" />
  </svg>
);
const MonitorIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="4" width="18" height="12" rx="2" />
    <path d="M8 20h8M12 16v4" />
  </svg>
);

const OPTIONS = [
  { id: "light" as const, Icon: SunIcon },
  { id: "dark" as const, Icon: MoonIcon },
  { id: "system" as const, Icon: MonitorIcon },
];

// Three-way Light/Dark/System switch. Reads/writes via next-themes, which
// persists the choice to localStorage (key "aivora-theme") and reacts to OS
// theme changes while on System. Rendered inert until mount so the selected
// state never differs between server and client markup.
export default function ThemeToggle({ labels = EN_LABELS, className = "" }: { labels?: ThemeLabels; className?: string }) {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time "client has mounted" flag, required to avoid a hydration mismatch on the selected option
  useEffect(() => { setMounted(true); }, []);

  return (
    <div
      role="radiogroup"
      aria-label={labels.theme}
      className={`inline-flex items-center gap-0.5 rounded-full bg-surface p-0.5 ${className}`}
    >
      {OPTIONS.map(({ id, Icon }) => {
        const label = labels[id];
        const active = mounted && theme === id;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={label}
            title={label}
            onClick={() => setTheme(id)}
            className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent ${
              active ? "brand-gradient-bg text-white" : "text-secondary hover:bg-surface-hover hover:text-foreground"
            }`}
          >
            <Icon />
          </button>
        );
      })}
    </div>
  );
}
