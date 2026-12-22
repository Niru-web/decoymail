"use client";
import { Analytics } from "@vercel/analytics/next";

// Counts page visits with Vercel Web Analytics (no cookies).
// Only the page path is sent: query strings and #hash are removed,
// and the app never puts pasted emails or account details in the address bar.
export function VisitorAnalytics() {
  return (
    <Analytics
      beforeSend={(event) => {
        const url = new URL(event.url);
        url.search = "";
        url.hash = "";
        return { ...event, url: url.toString() };
      }}
    />
  );
}
