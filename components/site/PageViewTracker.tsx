"use client";

// Records one page_view event per route the visitor actually opens, through
// the site's own event helper (lib/events.ts → POST /api/_site/events).
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { track } from "@/lib/events";

export function PageViewTracker() {
  const pathname = usePathname();
  useEffect(() => {
    track("page_view");
  }, [pathname]);
  return null;
}
