"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Show } from "@clerk/nextjs";
import logoMark from "../../../public/logo-mark.png";
import ThemeToggle from "../ThemeToggle";

const NAV_LINKS = [
  { href: "/features", label: "Features" },
  { href: "/pricing", label: "Pricing" },
  { href: "/about", label: "About" },
  { href: "/faq", label: "FAQ" },
  { href: "/contact", label: "Contact" },
];

export default function SiteHeader() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-panel/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2" onClick={() => setOpen(false)}>
          <Image src={logoMark} alt="Aivora AI" width={36} height={36} className="rounded-xl ring-1 ring-border dark:ring-0" priority />
          <span className="text-base font-semibold text-foreground">Aivora AI</span>
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-6 text-sm font-medium text-secondary md:flex">
          {NAV_LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="hover:text-foreground">
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <ThemeToggle />
          <Show when="signed-out">
            <Link href="/sign-in" className="rounded-full px-4 py-2 text-sm font-medium text-foreground hover:bg-surface">
              Sign in
            </Link>
            <Link href="/sign-up" className="brand-gradient-bg rounded-full px-4 py-2 text-sm font-medium text-white">
              Get started
            </Link>
          </Show>
          <Show when="signed-in">
            <Link href="/" className="brand-gradient-bg rounded-full px-4 py-2 text-sm font-medium text-white">
              Open app
            </Link>
          </Show>
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="mobile-nav"
          aria-label={open ? "Close menu" : "Open menu"}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border text-foreground md:hidden"
        >
          <span aria-hidden="true" className="relative block h-3 w-5">
            <span className={`absolute inset-x-0 top-0 h-0.5 bg-current transition ${open ? "translate-y-1.5 rotate-45" : ""}`} />
            <span className={`absolute inset-x-0 top-1.5 h-0.5 bg-current transition ${open ? "opacity-0" : ""}`} />
            <span className={`absolute inset-x-0 top-3 h-0.5 bg-current transition ${open ? "-translate-y-1.5 -rotate-45" : ""}`} />
          </span>
        </button>
      </div>

      {open && (
        <nav id="mobile-nav" aria-label="Mobile" className="border-t border-border bg-panel px-4 py-3 md:hidden">
          <ul className="flex flex-col gap-1 text-sm font-medium text-foreground">
            {NAV_LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href} onClick={() => setOpen(false)} className="block rounded-lg px-3 py-2 hover:bg-surface">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-secondary">Theme</span>
            <ThemeToggle />
          </div>
          <div className="mt-3 flex flex-col gap-2">
            <Show when="signed-out">
              <Link
                href="/sign-in"
                onClick={() => setOpen(false)}
                className="rounded-full border border-border px-4 py-2 text-center text-sm font-medium text-foreground"
              >
                Sign in
              </Link>
              <Link
                href="/sign-up"
                onClick={() => setOpen(false)}
                className="brand-gradient-bg rounded-full px-4 py-2 text-center text-sm font-medium text-white"
              >
                Get started
              </Link>
            </Show>
            <Show when="signed-in">
              <Link
                href="/"
                onClick={() => setOpen(false)}
                className="brand-gradient-bg rounded-full px-4 py-2 text-center text-sm font-medium text-white"
              >
                Open app
              </Link>
            </Show>
          </div>
        </nav>
      )}
    </header>
  );
}
