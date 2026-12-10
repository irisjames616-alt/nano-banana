// The site's event record — client side. Reports an event to the Worker's
// POST /api/_site/events at the moment it happens (never on page load; the
// page_view is reported when the visitor's page view is rendered, in
// components/site/PageViewTracker.tsx).
"use client";

export type SiteEventName =
  | "task_start"
  | "task_complete"
  | "export"
  | "checkout"
  | "purchase"
  | "price_view"
  | "page_view";

export function track(name: SiteEventName, props?: Record<string, unknown>): void {
  if (typeof window === "undefined") return;
  const body = JSON.stringify({
    name,
    path: window.location.pathname,
    props: props && Object.keys(props).length ? props : null,
  });
  try {
    const sent = navigator.sendBeacon?.("/api/_site/events", new Blob([body], { type: "application/json" }));
    if (sent) return;
  } catch {
    // fall through to fetch
  }
  void fetch("/api/_site/events", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
    keepalive: true,
  }).catch(() => undefined);
}
