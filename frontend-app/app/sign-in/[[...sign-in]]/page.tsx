"use client";

import { Suspense, useEffect, useState } from "react";
import Image from "next/image";
import { SignIn } from "@clerk/nextjs";
import { useTheme } from "next-themes";
import logo from "../../../public/logo.png";

export default function SignInPage() {
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time "client has mounted" flag, required before trusting useTheme()'s resolvedTheme over the light default
  useEffect(() => { setMounted(true); }, []);
  const isDark = mounted && resolvedTheme === "dark";

  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-center gap-6 bg-background p-4">
      <Image src={logo} alt="Aivora AI" width={120} height={123} priority className="rounded-2xl" />
      <Suspense fallback={null}>
        <SignIn
          fallbackRedirectUrl="/"
          appearance={{
            variables: {
              colorPrimary: "#3b82f6",
              colorBackground: isDark ? "#121936" : "#ffffff",
              colorForeground: isDark ? "#eef0ff" : "#0f1535",
              colorMutedForeground: isDark ? "#7c84ad" : "#8a8fb0",
              colorInput: isDark ? "#1a2347" : "#f8f9ff",
              colorInputForeground: isDark ? "#eef0ff" : "#0f1535",
            },
          }}
        />
      </Suspense>
    </div>
  );
}
