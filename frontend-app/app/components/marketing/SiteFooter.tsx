import Link from "next/link";
import Image from "next/image";
import logoMark from "../../../public/logo-mark.png";
import FooterYear from "./FooterYear";

const LEGAL_LINKS = [
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
  { href: "/cookies", label: "Cookies" },
  { href: "/refund", label: "Refund" },
];

export default function SiteFooter() {
  return (
    <footer className="border-t border-border bg-panel">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-2">
          <Image src={logoMark} alt="Aivora AI" width={28} height={28} className="rounded-lg ring-1 ring-border dark:ring-0" />
          <span className="text-sm font-semibold text-foreground">Aivora AI</span>
        </div>

        <nav aria-label="Legal" className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-secondary">
          {LEGAL_LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="hover:text-foreground">
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="flex flex-col gap-1 text-xs text-muted md:items-end">
          <span>
            &copy; <FooterYear /> Aivora AI. All rights reserved.
          </span>
          <span>Made with Aivora AI.</span>
        </div>
      </div>
    </footer>
  );
}
