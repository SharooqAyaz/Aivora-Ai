"use client";

import { useEffect, useState } from "react";
import { ClerkProvider } from "@clerk/nextjs";
import { ThemeProvider, useTheme } from "next-themes";

// Clerk's appearance is a JS object, not CSS, so it can't react to the
// [data-theme] attribute on its own - it needs the resolved theme from
// next-themes. Kept as its own component (instead of inline in Providers)
// so useTheme() only re-renders this subtree, not the whole provider tree.
// A single long-lived <ClerkProvider> just gets a new `appearance` prop
// rather than being swapped/remounted, so auth state is never disturbed.
function ThemedClerkProvider({ children }: { children: React.ReactNode }) {
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time "client has mounted" flag, required before trusting useTheme()'s resolvedTheme over the light default
  useEffect(() => { setMounted(true); }, []);
  // Before mount, resolvedTheme is unreliable; defaulting to the light
  // appearance here matches the light-by-default look and avoids a flash
  // of Clerk's own default (non-brand) theme.
  const isDark = mounted && resolvedTheme === "dark";
  return (
    <ClerkProvider
      appearance={{
        variables: {
          colorPrimary: "#3b82f6",
          colorBackground: isDark ? "#121936" : "#ffffff",
          colorForeground: isDark ? "#eef0ff" : "#0f1535",
          colorMutedForeground: isDark ? "#7c84ad" : "#8a8fb0",
          colorInput: isDark ? "#1a2347" : "#f8f9ff",
          colorInputForeground: isDark ? "#eef0ff" : "#0f1535",
          colorNeutral: isDark ? "#eef0ff" : "#0f1535",
        },
      }}
    >
      {children}
    </ClerkProvider>
  );
}

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="data-theme" defaultTheme="system" enableSystem storageKey="aivora-theme">
      <ThemedClerkProvider>{children}</ThemedClerkProvider>
    </ThemeProvider>
  );
}
