"use client";

import { useEffect, useState } from "react";

// A fixed fallback so the prerendered HTML never calls new Date() (which cacheComponents
// treats as an unstable value and refuses to prerender). Updated to the real year after
// mount - same digit count, so there's no layout shift while that happens.
const FALLBACK_YEAR = 2026;

export default function FooterYear() {
  const [year, setYear] = useState(FALLBACK_YEAR);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of the real client clock after mount, so the prerendered HTML never has to call new Date()
  useEffect(() => { setYear(new Date().getFullYear()); }, []);

  return <>{year}</>;
}
