// "What does this sender know about you?"
// Your real bank knows your name and account number. Someone emailing thousands of
// strangers usually doesn't. The user saves their name and the last 4 digits once (only
// in their browser), and we show which of those this email really contains.
// This is a hint, not proof: real companies send general emails too, and scammers
// sometimes have leaked details.

import { LIFE_BRANDS, type LifeProfile } from "./myLife.ts";
import { claimsToBe, greetingOf, headerValue } from "./realEmail.ts";

export type Fact = {
  label: string;
  realKnows: string; // what the real company knows: "Niru"
  emailShows: string; // what this email shows
  status: "shown" | "missing" | "other"; // "other" = a different account number
};
export type SenderKnows = { brand: string; facts: Fact[] };

// Every sender knows your email address, and links or address lines can hold your name by
// accident, so none of these count as knowing you.
const messageOnly = (raw: string) =>
  raw
    .replace(/^(?:from|to|cc|reply-to|return-path|delivered-to|message-id|authentication-results|received-spf):.*$/gim, "")
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/\S+@\S+/g, " ");

// Banks shorten names ("NIRANJANA R"), so one full word of the name is enough
function hasName(text: string, name: string): boolean {
  const words = name.toLowerCase().match(/[\p{L}\p{M}]+/gu) ?? [];
  const long = words.filter((w) => w.length >= 3);
  const inEmail = new Set(text.toLowerCase().match(/[\p{L}\p{M}]+/gu) ?? []);
  return (long.length ? long : words).some((w) => inEmail.has(w));
}

// The last 4 digits of every account or card number: "XX4321", "ending in 4321",
// "account no. 00012344321". Amounts, years and phone numbers are not account numbers.
const ACCOUNT_NUMBER = new RegExp(
  "(?:" +
    "(?:(?<!\\p{L})|(?<=a/c))[x*•#]+[\\s-]*" +
    "|\\bending\\s+(?:(?:in|with)\\s+)?" +
    "|\\b(?:account|a/c|acct|card)(?:\\s+(?:number|no\\b\\.?))?(?:\\s+is)?[\\s:.-]*" +
    ")\\d*(\\d{4})(?!\\d|[.,]\\d)",
  "giu"
);
const accountNumbers = (text: string) => [...new Set([...text.matchAll(ACCOUNT_NUMBER)].map((m) => m[1]))];

// Pass the email through readableEmail() first.
export function whatSenderKnows(raw: string, profile: LifeProfile): SenderKnows | null {
  const mine = LIFE_BRANDS.filter((b) => profile.brands.includes(b.id));
  const from = headerValue(raw, "From");
  const brand =
    mine.find((b) => b.match.test(from)) ?? mine.find((b) => claimsToBe(raw, { name: b.label, site: "" }));
  if (!brand) return null;

  const text = messageOnly(raw);
  const facts: Fact[] = [];

  const name = profile.name.trim();
  if (name) {
    const shown = hasName(text, name);
    const greeting = greetingOf(raw);
    facts.push({
      label: "Your name",
      realKnows: name,
      emailShows: shown ? "Your name is in it" : greeting ? `Only says "${greeting}"` : "Your name is not in it",
      status: shown ? "shown" : "missing",
    });
  }

  const last4 = brand.bank ? profile.last4[brand.id] : undefined;
  if (last4?.length === 4) {
    const numbers = accountNumbers(text);
    const shown = numbers.includes(last4);
    facts.push({
      label: "Your account number",
      realKnows: `Ends in ${last4}`,
      emailShows: shown
        ? `Shows ${last4}`
        : numbers.length
          ? `Shows ${numbers.slice(0, 3).join(", ")}. Is that yours too?`
          : "Your number is not in it",
      status: shown ? "shown" : numbers.length ? "other" : "missing",
    });
  }

  return facts.length ? { brand: brand.label, facts } : null;
}
