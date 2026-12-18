import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Providers from "./components/Providers";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
const DESCRIPTION =
  "Your personal AI assistant for tasks, reminders, expenses, documents, web search and travel search — in 30+ languages.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Aivora AI", template: "%s | Aivora AI" },
  description: DESCRIPTION,
  openGraph: {
    siteName: "Aivora AI",
    title: "Aivora AI",
    description: DESCRIPTION,
    images: ["/logo.png"],
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "Aivora AI",
    description: DESCRIPTION,
    images: ["/logo.png"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
