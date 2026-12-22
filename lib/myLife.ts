// "This doesn't match YOUR life"
// The user tells PhishGuard once which banks / apps they really use. The list
// stays in their browser (localStorage) and is never sent to the server.
// An email claiming to be from a brand they don't use is an instant red flag.

export type LifeProfile = {
  brands: string[];
  expectingParcel: boolean;
  name: string;
  last4: Record<string, string>; // bank id → last 4 digits of the account
};

export const LIFE_BRANDS: { id: string; label: string; match: RegExp; bank?: boolean }[] = [
  { id: "sbi", label: "SBI", match: /\b(?:sbi|state bank of india|yono)\b/i, bank: true },
  { id: "hdfc", label: "HDFC Bank", match: /\bhdfc\b/i, bank: true },
  { id: "icici", label: "ICICI Bank", match: /\bicici\b/i, bank: true },
  { id: "axis", label: "Axis Bank", match: /\baxis bank\b/i, bank: true },
  { id: "kotak", label: "Kotak", match: /\bkotak\b/i, bank: true },
  { id: "paypal", label: "PayPal", match: /\bpaypal\b/i },
  { id: "amazon", label: "Amazon", match: /\bamazon\b|\bamaz0n\b/i },
  { id: "flipkart", label: "Flipkart", match: /\bflipkart\b/i },
  { id: "netflix", label: "Netflix", match: /\bnetflix\b/i },
  { id: "apple", label: "Apple / iCloud", match: /\b(?:apple id|icloud|apple support)\b/i },
  { id: "microsoft", label: "Microsoft / Outlook", match: /\b(?:microsoft|outlook|office ?365)\b/i },
];

const PARCEL = /\b(?:parcel|package|shipment|courier|delivery)\b[^.\n]{0,60}\b(?:held|failed|pending|customs|re-?schedule|undelivered|on hold)\b/i;

export type LifeMismatch = { label: string; reason: string };

export const EMPTY_PROFILE: LifeProfile = { brands: [], expectingParcel: false, name: "", last4: {} };

export function checkMyLife(raw: string, profile: LifeProfile): LifeMismatch[] {
  if (!profile.brands.length) return []; // not set up yet
  const out: LifeMismatch[] = [];
  for (const b of LIFE_BRANDS) {
    if (b.match.test(raw) && !profile.brands.includes(b.id))
      out.push({
        label: b.label,
        reason: `This email talks about ${b.label}, but you told PhishGuard you don't use ${b.label}. Why would they email you?`,
      });
  }
  if (!profile.expectingParcel && PARCEL.test(raw))
    out.push({
      label: "Parcel",
      reason: "This email says your parcel has a problem, but you said you aren't expecting any delivery.",
    });
  return out;
}
