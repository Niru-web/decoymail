// "Your real email vs this one"
// The user saves one email they KNOW is real (an old bank statement, an order they
// placed). We keep a small "fingerprint" of it in their browser. Later, when an email
// claims to be from the same company, we put the two next to each other.

import { analyzeEmail, isBrandDomain } from "./analyzer.ts";
import { LIFE_BRANDS } from "./myLife.ts";
import { findRequests, REQUEST_LABEL, type RequestType } from "./officialWarnings.ts";

export type RealEmail = {
  name: string; // "SBI"
  site: string; // the sender's main domain: "sbi.co.in"
  linkSites: string[];
  greeting: string; // "Dear Niru", or "" when there is none
  asks: RequestType[];
  example?: boolean; // made from our made-up example, not from a real email
};

export type Row = {
  label: string;
  real: string;
  current: string;
  status: "same" | "different" | "unsure";
};
export type Comparison = { real: RealEmail; rows: Row[]; verdict: "different" | "unsure" | "same" };

// Endings where the name is one step further left: "sbi.co.in", not "co.in"
const TWO_PART_ENDING = /(?:^|\.)(?:(?:co|com|net|org|gov|nic|ac|bank|fin|firm|gen|ind)\.in|(?:co|com|org|gov|ac)\.[a-z]{2})$/;

// Anyone can send from these, so the domain says nothing about the company
const SHARED_SITES = [
  "gmail.com", "googlemail.com", "outlook.com", "hotmail.com", "live.com", "yahoo.com", "yahoo.co.in",
  "yahoo.in", "icloud.com", "proton.me", "protonmail.com", "rediffmail.com", "zoho.com", "zohomail.in",
  "amazonses.com", "amazonaws.com", "googlegroups.com",
];

// "alerts.sbi.co.in" → "sbi.co.in"
export function siteOf(host: string): string {
  const h = host.toLowerCase().replace(/\.$/, "");
  if (/^[\d.]+$/.test(h)) return h; // raw IP address
  const parts = h.split(".");
  return parts.slice(TWO_PART_ENDING.test(parts.slice(-2).join(".")) ? -3 : -2).join(".");
}

export const headerValue = (raw: string, name: string) =>
  raw.match(new RegExp(`^${name}:[^\\S\\n]*(.*)$`, "im"))?.[1] ?? "";

// The real address is the last one: the display name can contain a fake one
const addressSite = (header: string) => {
  const host = header.match(/<[^<>@\s]+@([\w.-]+)>\s*$/)?.[1] ?? header.match(/@([\w.-]+)\s*$/)?.[1];
  return host ? siteOf(host) : "";
};

function linkSitesOf(raw: string): string[] {
  const sites = new Set<string>();
  for (const url of raw.match(/https?:\/\/[^\s"'<>)]+/gi) ?? []) {
    try {
      sites.add(siteOf(new URL(url).hostname));
    } catch {}
  }
  return [...sites];
}

export const greetingOf = (raw: string) =>
  raw.match(/^[^\S\n]*((?:dear|hi|hello|namaste|vanakkam)[^\S\n]+[^\n,!.:]{1,40})/im)?.[1].trim() ?? "";

const GENERIC =
  /\b(?:customer|user|sir|madam|member|client|holder|friend|there|all|team|valued|subscriber|beneficiary)\b|@/i;

// Gmail writes its own result in the first Authentication-Results line.
// Lines further down can be written by the sender, so they don't count.
const senderCheck = (raw: string): "pass" | "fail" | "unknown" => {
  const result = headerValue(raw, "Authentication-Results").match(/\bdmarc=(\w+)/i)?.[1].toLowerCase();
  return result === "pass" ? "pass" : result === "fail" ? "fail" : "unknown";
};

// Pass the email through readableEmail() first.
export function learnRealEmail(raw: string): { real: RealEmail } | { error: string } {
  const from = headerValue(raw, "From");
  const site = addressSite(from);
  if (!site || senderCheck(raw) === "unknown")
    return {
      error: "We need the full email to be sure it is real. In Gmail on a computer: open it → ⋮ → Show original → Copy to clipboard.",
    };
  if (SHARED_SITES.includes(site))
    return { error: `Anyone can make a ${site} address. Save an email sent from a company's own address.` };
  // Saving a fake as "real" would make every later fake look fine
  if (senderCheck(raw) === "fail" || analyzeEmail(raw).findings.some((f) => f.severity === "high"))
    return { error: "This email has warning signs itself, so we did not save it as real. Pick another one." };

  const siteName = site.split(".")[0];
  const name =
    LIFE_BRANDS.find((b) => b.match.test(from) || b.id === siteName)?.label ??
    siteName[0].toUpperCase() + siteName.slice(1);
  return {
    real: {
      name,
      site,
      linkSites: linkSitesOf(raw),
      greeting: greetingOf(raw),
      asks: findRequests(raw).map((r) => r.type),
    },
  };
}

// Does this email claim to be from the saved company? Only mentioning it is not enough:
// a friend can write "I paid with SBI".
export function claimsToBe(raw: string, real: Pick<RealEmail, "name" | "site">): boolean {
  const names = [real.name, real.site.split(".")[0]]
    .filter((n) => n.length >= 3)
    .map((n) => `\\b${n.replace(/[^\w\s]/g, "\\$&")}\\b`);
  const brand = LIFE_BRANDS.find((b) => b.label === real.name);
  if (brand) names.push(brand.match.source);
  if (!names.length) return false;
  const any = `(?:${names.join("|")})`;
  return (
    new RegExp(any, "i").test(headerValue(raw, "From")) ||
    new RegExp(
      `\\b(?:dear|your)\\s+${any}|${any}\\s+(?:bank\\s+)?(?:account|customer|card|kyc|alerts?|support|security|team)\\b`,
      "i"
    ).test(raw)
  );
}

const list = (items: string[]) =>
  items.length > 3 ? `${items.slice(0, 3).join(", ")} +${items.length - 3} more` : items.join(", ");

export function compareWithReal(raw: string, saved: RealEmail[]): Comparison | null {
  const site = addressSite(headerValue(raw, "From"));
  const real = saved.find((r) => r.site === site) ?? saved.find((r) => claimsToBe(raw, r));
  if (!real) return null;

  const check = senderCheck(raw);
  const isKnown = (s: string) =>
    !SHARED_SITES.includes(s) && isBrandDomain(real.name.split(" ")[0].toLowerCase(), s);
  const rows: Row[] = [];

  // Companies can have more than one real address, so a known one is not called fake
  const sameSender = site === real.site;
  rows.push({
    label: "Sent from",
    real: real.site,
    current: site || "Not in the text you pasted",
    status: !site ? "unsure" : sameSender ? "same" : isKnown(site) ? "unsure" : "different",
  });

  rows.push({
    label: "Sender check",
    real: "Passed",
    current: check === "pass" ? "Passed" : check === "fail" ? "Failed: the sender address may be forged" : "Not in the text you pasted",
    status: check === "pass" ? "same" : check === "fail" ? "different" : "unsure",
  });

  const replySite = addressSite(headerValue(raw, "Reply-To"));
  if (replySite && replySite !== real.site && replySite !== site)
    rows.push({ label: "Replies go to", real: real.site, current: replySite, status: isKnown(replySite) ? "unsure" : "different" });

  const verified = sameSender && check === "pass";
  const linkSites = linkSitesOf(raw);
  if (linkSites.length) {
    const added = linkSites.filter((s) => s !== real.site && !real.linkSites.includes(s));
    rows.push({
      label: "Links open",
      real: list(real.linkSites) || "No links",
      current: list(added.length ? added : linkSites),
      status: !added.length ? "same" : verified || added.every(isKnown) ? "unsure" : "different",
    });
  }

  const greeting = greetingOf(raw);
  if (real.greeting && !GENERIC.test(real.greeting) && greeting)
    rows.push({
      label: "Calls you",
      real: real.greeting,
      current: greeting,
      status: GENERIC.test(greeting) ? "different" : greeting.toLowerCase() === real.greeting.toLowerCase() ? "same" : "unsure",
    });

  const asks = findRequests(raw).map((r) => r.type);
  const newAsks = asks.filter((a) => !real.asks.includes(a));
  const names = (types: RequestType[]) => types.map((t) => REQUEST_LABEL[t]).join(", ");
  rows.push({
    label: "Asks you for",
    real: names(real.asks) || "Nothing secret",
    current: names(newAsks.length ? newAsks : asks) || "Nothing secret",
    status: newAsks.length ? "different" : "same",
  });

  const verdict = rows.some((r) => r.status === "different")
    ? "different"
    : rows.some((r) => r.status === "unsure") ? "unsure" : "same";
  return { real, rows, verdict };
}

// Made up, so people can try the feature without opening their own inbox
export const EXAMPLE_REAL_EMAIL = `From: SBI Alerts <alerts@alerts.sbi.co.in>
Subject: Your monthly e-statement
Authentication-Results: mx.google.com; spf=pass; dkim=pass; dmarc=pass

Dear Niru,

Your e-statement for account XX4321 is ready. See it in the YONO app or at
https://www.onlinesbi.sbi

SBI will never ask you to share your OTP or PIN.`;
