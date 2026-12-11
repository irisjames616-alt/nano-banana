"use client";

// Records one page_view event per route the visitor actually opens, through
// the site's own event helper (lib/events.ts → POST /api/_site/events).
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { track } from "@/lib/events";

export function PageViewTracker() {
  const pathname = usePathname();
  useEffect(() => {
    // The visit event: a page_view whose props carry entrance: true, as the
    // first page view of a tab does (keyed per tab in sessionStorage).
    const key = "nb-entrance-seen";
    const first = window.sessionStorage.getItem(key) === null;
    if (first) window.sessionStorage.setItem(key, "1");
    track("page_view", first ? { entrance: true } : undefined);
  }, [pathname]);
  return null;
}
