"use client";

import { useSyncExternalStore } from "react";

/** The current year, read in the browser (blank on the server and during hydration, so the prerendered page never goes stale). */
export function FooterYear() {
  const year = useSyncExternalStore(
    () => () => {},
    () => String(new Date().getFullYear()),
    () => "",
  );
  return <>{year}</>;
}
