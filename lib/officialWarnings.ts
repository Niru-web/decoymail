// "Your bank itself says NO"
// Finds what the email asks you to do (share OTP, update KYC, ...) and puts the
// impersonated brand's own official guidance right next to it, with a link to
// the brand's real page so the user can check it themselves.

export type RequestType = "otp" | "card" | "password" | "kyc" | "remoteApp" | "fee" | "identity";

export type Contradiction = {
  type: RequestType;
  emailAsks: string; // the exact words found in the email
  officialSays: string; // the brand's guidance, in plain words
  sourceName: string;
  sourceUrl: string;
};

export type BankSaysNo = {
  brand: string; // the brand the email pretends to be, or "RBI" when none is named
  contradictions: Contradiction[];
};

// Verbs that mean "give us / do this". Kept short on purpose to stay readable.
const ASK = "(?:share|enter|provide|send|confirm|update|verify|submit|reply with|tell us|give|fill|complete|re-?enter)";

const REQUESTS: Record<RequestType, { pattern: RegExp; what: string }> = {
  otp: { pattern: new RegExp(`${ASK}\\b[^.\\n]{0,40}\\b(?:otp|one[- ]time password|verification code)`, "i"), what: "OTP" },
  card: { pattern: new RegExp(`${ASK}\\b[^.\\n]{0,40}\\b(?:cvv|atm pin|card pin|\\bpin\\b|card number|expiry date)`, "i"), what: "card details or PIN" },
  password: { pattern: new RegExp(`${ASK}\\b[^.\\n]{0,40}\\b(?:password|login details|credentials|net ?banking id)`, "i"), what: "password" },
  kyc: { pattern: /\b(?:update|complete|verify|re-?kyc)\b[^.\n]{0,30}\bkyc\b|\bkyc\b[^.\n]{0,40}\b(?:expired?|pending|blocked|suspend(?:ed)?|update)/i, what: "KYC update" },
  remoteApp: { pattern: /\b(?:install|download)\b[^.\n]{0,40}\b(?:anydesk|teamviewer|quick ?support|rustdesk|airdroid)\b/i, what: "remote access app" },
  fee: { pattern: /\b(?:pay|deposit|transfer)\b[^.\n]{0,40}(?:processing|registration|release|clearance|customs)?\s*(?:fee|charge|charges)\b/i, what: "a fee" },
  identity: { pattern: new RegExp(`${ASK}\\b[^.\\n]{0,40}\\b(?:aadhaar|aadhar|pan card|pan number)`, "i"), what: "Aadhaar / PAN" },
};

// "never share your OTP" is advice, not a request — real bank emails say this.
// So is "we will never ask you to share your OTP".
const NEGATION = /\b(?:never|do not|don't|dont|not)\s+(?:(?:\w+\s+){0,2}|asks?\s+(?:\w+\s+){1,2}to\s+)$/i;

type Official = {
  name: string;
  match: RegExp; // how the brand is named in an email
  sourceName: string;
  sourceUrl: string;
  says: Partial<Record<RequestType, string>>;
};

// Guidance is paraphrased from each brand's public security page (linked).
const BANK_RULE =
  "never asks for your OTP, PIN, CVV or password by email, SMS or phone call.";

const OFFICIAL: Official[] = [
  {
    name: "SBI",
    match: /\b(?:sbi|state bank of india|yono)\b/i,
    sourceName: "SBI Cyber Security page",
    sourceUrl: "https://sbi.bank.in/en/web/personal-banking/cyber-security",
    says: {
      otp: `SBI ${BANK_RULE}`,
      card: `SBI ${BANK_RULE}`,
      password: `SBI ${BANK_RULE}`,
      kyc: "SBI does not send links to update KYC. KYC is done at your branch or inside the official YONO / OnlineSBI app.",
      remoteApp: "SBI never asks customers to install screen-sharing apps like AnyDesk or TeamViewer.",
    },
  },
  {
    name: "HDFC Bank",
    match: /\bhdfc\b/i,
    sourceName: "HDFC Bank phishing guide",
    sourceUrl: "https://www.hdfcbank.com/personal/resources/learning-centre/secure/what-is-phishing-and-how-to-prevent-it",
    says: {
      otp: `HDFC Bank ${BANK_RULE}`,
      card: `HDFC Bank ${BANK_RULE}`,
      password: `HDFC Bank ${BANK_RULE}`,
      kyc: "HDFC Bank does not ask you to update KYC through links in emails or SMS.",
      remoteApp: "HDFC Bank never asks customers to install screen-sharing apps.",
    },
  },
  {
    name: "ICICI Bank",
    match: /\bicici\b/i,
    sourceName: "ICICI Bank Safe Banking page",
    sourceUrl: "https://www.icici.bank.in/online-safe-banking",
    says: {
      otp: `ICICI Bank ${BANK_RULE}`,
      card: `ICICI Bank ${BANK_RULE}`,
      password: `ICICI Bank ${BANK_RULE}`,
      kyc: "ICICI Bank warns that KYC update links sent by email or SMS are a common fraud.",
      remoteApp: "ICICI Bank never asks customers to install screen-sharing apps.",
    },
  },
  {
    name: "PayPal",
    match: /\bpaypal\b/i,
    sourceName: "PayPal: How to identify fake messages",
    sourceUrl: "https://www.paypal.com/ca/security/learn-about-fake-messages",
    says: {
      otp: "PayPal will never ask you to share a one-time code by email.",
      card: "PayPal will never ask for your full card number, bank details or PIN in an email.",
      password: "PayPal will never ask for your password in an email.",
      fee: "PayPal does not ask you to pay a fee to receive or release money.",
    },
  },
];

// Fallback for any bank-themed email that names no brand we know.
const RBI: Official = {
  name: "RBI",
  match: /./,
  sourceName: "RBI 'BE(A)WARE' booklet",
  sourceUrl: "https://www.rbi.org.in/commonman/Upload/english/Content/PDFs/English%20BEAWARE.pdf",
  says: {
    otp: "RBI warns: banks never ask for OTP, PIN, CVV or passwords. Never share them with anyone.",
    card: "RBI warns: banks never ask for OTP, PIN, CVV or passwords. Never share them with anyone.",
    password: "RBI warns: banks never ask for OTP, PIN, CVV or passwords. Never share them with anyone.",
    kyc: "RBI warns that fake 'KYC expired' messages with links are a common fraud. Update KYC only at your bank.",
    remoteApp: "RBI warns never to install screen-sharing apps on the advice of unknown callers.",
    fee: "RBI does not hold money for anyone or ask for fees to release prizes or funds.",
    identity: "RBI warns never to share KYC documents such as Aadhaar or PAN with unknown people.",
  },
};

export function findRequests(raw: string): { type: RequestType; words: string }[] {
  const found: { type: RequestType; words: string }[] = [];
  for (const [type, { pattern }] of Object.entries(REQUESTS) as [RequestType, { pattern: RegExp }][]) {
    const g = new RegExp(pattern.source, "gi");
    for (const m of raw.matchAll(g)) {
      const before = raw.slice(Math.max(0, m.index - 40), m.index);
      if (NEGATION.test(before)) continue;
      found.push({ type, words: m[0].replace(/\s+/g, " ").trim() });
      break;
    }
  }
  return found;
}

export function bankSaysNo(raw: string): BankSaysNo | null {
  const requests = findRequests(raw);
  if (!requests.length) return null;

  const brand = OFFICIAL.find((o) => o.match.test(raw));
  const contradictions: Contradiction[] = [];
  for (const r of requests) {
    // Prefer the impersonated brand's own words; fall back to RBI.
    const src = brand?.says[r.type] ? brand : RBI.says[r.type] ? RBI : null;
    if (!src) continue;
    contradictions.push({
      type: r.type,
      emailAsks: r.words,
      officialSays: src.says[r.type]!,
      sourceName: src.sourceName,
      sourceUrl: src.sourceUrl,
    });
  }
  return contradictions.length ? { brand: brand?.name ?? "RBI", contradictions } : null;
}

export const REQUEST_LABEL: Record<RequestType, string> = Object.fromEntries(
  Object.entries(REQUESTS).map(([k, v]) => [k, v.what])
) as Record<RequestType, string>;
