import { checkJobScam } from "./jobScam.ts";

export type Severity = "low" | "medium" | "high";
export type Finding = { label: string; detail: string; severity: Severity };

const URGENT_WORDS = [
  "urgent", "immediately", "verify your account", "suspended", "click here",
  "act now", "limited time", "unusual activity", "confirm your", "password",
  "you have won", "prize", "refund", "account will be closed",
];
const SHORTENERS = ["bit.ly", "tinyurl.com", "t.co", "goo.gl", "is.gd", "cutt.ly", "rb.gy"];
const WEIGHTS: Record<Severity, number> = { low: 5, medium: 15, high: 30 };

// Brands attackers love to impersonate → their real domains
const BRANDS: Record<string, string[]> = {
  paypal: ["paypal.com"],
  google: ["google.com", "gmail.com", "googlemail.com", "googleapis.com", "googleusercontent.com", "googlegroups.com"],
  amazon: ["amazon.com", "amazon.in", "media-amazon.com", "ssl-images-amazon.com", "amazonses.com", "amazonaws.com"],
  microsoft: ["microsoft.com", "outlook.com", "live.com", "microsoftonline.com"],
  apple: ["apple.com", "icloud.com"],
  netflix: ["netflix.com"],
  // Only real Indian banks can get a .bank.in address
  sbi: ["sbi.co.in", "onlinesbi.sbi", "bank.in", "sbicard.com"],
  hdfc: ["hdfcbank.com", "hdfcbank.net", "bank.in"],
  icici: ["icicibank.com", "bank.in"],
};

const domainOf = (email: string) => email.split("@")[1]?.toLowerCase() ?? "";

// Turns tricks like "paypa1" or "amaz0n" back into normal letters
const normalize = (s: string) =>
  s.toLowerCase().replace(/0/g, "o").replace(/1/g, "l").replace(/3/g, "e").replace(/5/g, "s");

const isOfficial = (host: string, domains: string[]) =>
  domains.some((d) => host === d || host.endsWith("." + d));

// Is this one of the brand's own domains? Unknown brands give false.
export const isBrandDomain = (brand: string, host: string) => isOfficial(host, BRANDS[brand] ?? []);

// Short names like "sbi" hide inside normal words ("usbinfo"), so they must
// start a word or follow common prefixes such as "online" / "my".
const brandIn = (n: string, brand: string) =>
  brand.length > 4 ? n.includes(brand) : new RegExp(`(?:^|[^a-z]|online|my)${brand}`).test(n);

function lookalikeBrand(host: string): string | null {
  const n = normalize(host);
  for (const [brand, domains] of Object.entries(BRANDS)) {
    if (brandIn(n, brand) && !isOfficial(host, domains)) return brand;
  }
  return null;
}

// "We do not need your password" and "never share your password" are safe advice,
// not a request. Every "password" in the email is checked on its own, so a scammer
// can't hide a real request by adding one safe sentence.
const SAFE_PASSWORD = new RegExp(
  "\\b(?:never|not|don[’']?t|won[’']?t)\\s+(?:ever\\s+)?" +
    "(?:" +
    // "never ask you to enter your ..."
    "ask(?:s|ed)?(?:\\s+\\w+){0,2}\\s+to\\s+\\w+(?:\\s+or\\s+\\w+)?" +
    // "do not need your ...", "never share your ..."
    "|(?:need|ask|require|request|want|collect|store|share|send|give|reveal|disclose)s?" +
    ")\\b([^.!?;:]*)$"
);
// Words that turn the sentence back into a request: "we don't need your ID, just your password"
const TURNS_BACK =
  /\b(?:but|just|only|instead|unless|until|except|enter|confirm|verify|type|update|submit|provide|reply|click|log ?in|sign ?in|reset)\b/;
// "If you do not send your password, ..." is a threat, not advice
const THREAT = /\b(?:if|unless|until)\b[^.!?;:]*$/;

function asksForPassword(text: string): boolean {
  for (const m of text.matchAll(/password/g)) {
    // Only look at the same paragraph, just before the word
    const before = text.slice(Math.max(0, m.index - 200), m.index).split(/\n\s*\n/).pop()!;
    const safe = before.match(SAFE_PASSWORD);
    if (!safe || TURNS_BACK.test(safe[1]) || THREAT.test(before.slice(0, safe.index))) return true;
  }
  return false;
}

// Lines that only exist in the full email (Gmail: Show original)
const HEADER_LINE =
  /^(?:Received|Return-Path|Message-ID|Authentication-Results|DKIM-Signature):|^From:.*@/im;

// Did the mail provider confirm who sent this? A "From:" line alone proves nothing.
function isSenderVerified(raw: string): boolean {
  // Only the headers at the top count, a scammer can write anything in the message
  const headers = raw.replace(/\r\n?/g, "\n").trimStart().split(/\n[ \t]*\n/)[0].replace(/\n[ \t]+/g, " ");
  // The first one was added last, by the reader's own mail provider
  const results = headers.match(/^Authentication-Results:(.*)$/im)?.[1] ?? "";
  if (/\bdmarc=pass\b/i.test(results)) return true;
  if (/\bdmarc=(?:fail|quarantine|reject)/i.test(results)) return false;

  // No DMARC set up: a DKIM signature from the sender's own domain is good too
  const from = domainOf(headers.match(/^From:.*?([\w.+-]+@[\w.-]+)/im)?.[1] ?? "");
  return (
    !!from &&
    [...results.matchAll(/\bdkim=pass\b[^;]*?\bheader\.[di]=[^\s;@]*@?([\w.-]+)/gi)].some(([, signer]) => {
      const d = signer.toLowerCase();
      return isOfficial(from, [d]) || isOfficial(d, [from]);
    })
  );
}

export function analyzeEmail(raw: string) {
  const findings: Finding[] = [];
  // Without links, so "/reset-password" inside a link is not read as a sentence
  const text = raw.replace(/https?:\/\/\S+/gi, " ").toLowerCase();

  // 1. Links
  const urls = raw.match(/https?:\/\/[^\s"'<>)]+/gi) ?? [];
  // Real emails repeat the same site in many links, so report each problem once per site
  const seen = new Set<string>();
  for (const url of urls) {
    let host = "";
    let hasLogin = false;
    try {
      const parsed = new URL(url);
      host = parsed.hostname.toLowerCase();
      hasLogin = !!(parsed.username || parsed.password);
    } catch {
      continue;
    }
    const key = `${host} ${hasLogin}`;
    if (seen.has(key)) continue;
    seen.add(key);

    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host))
      findings.push({ label: "Link points to a raw IP address", detail: url, severity: "high" });
    if (SHORTENERS.includes(host))
      findings.push({ label: "Shortened link hides real destination", detail: url, severity: "medium" });
    if (host.split(".").some((part) => part.startsWith("xn--")))
      findings.push({ label: "Look-alike (punycode) domain", detail: host, severity: "high" });
    if (host.split(".").length > 4 && !Object.values(BRANDS).some((d) => isOfficial(host, d)))
      findings.push({ label: "Unusually deep subdomain", detail: host, severity: "medium" });
    // "https://paypal.com@evil.com" opens evil.com. An "@" later in the link is harmless.
    if (hasLogin)
      findings.push({ label: "'@' trick in URL", detail: url, severity: "high" });

    const brand = lookalikeBrand(host);
    if (brand)
      findings.push({ label: `Link imitates ${brand} but is not official`, detail: host, severity: "high" });
  }

  // 2. Pressure language
  const hits = URGENT_WORDS.filter((w) =>
    w === "password" ? asksForPassword(text) : text.includes(w)
  );
  if (hits.length)
    findings.push({
      label: "Urgency / pressure language",
      detail: hits.join(", "),
      severity: hits.length >= 3 ? "high" : "medium",
    });

  // 3. Headers
  const from = raw.match(/^From:.*?([\w.+-]+@[\w.-]+)/im)?.[1];
  const replyTo = raw.match(/^Reply-To:.*?([\w.+-]+@[\w.-]+)/im)?.[1];

  if (from) {
    const brand = lookalikeBrand(domainOf(from));
    if (brand)
      findings.push({ label: `Sender impersonates ${brand}`, detail: from, severity: "high" });
  }

  if (from && replyTo && domainOf(from) !== domainOf(replyTo))
    findings.push({
      label: "Reply-To differs from sender",
      detail: `${from} → ${replyTo}`,
      severity: "high",
    });

  for (const check of ["spf", "dkim", "dmarc"]) {
    if (new RegExp(`${check}=(fail|softfail)`, "i").test(raw))
      findings.push({
        label: `${check.toUpperCase()} authentication failed`,
        detail: "Sender could not be verified",
        severity: "high",
      });
  }

  // 4. Fake job offers
  const jobScam = checkJobScam(raw);
  findings.push(...jobScam.findings);

  const score = Math.min(100, findings.reduce((sum, f) => sum + WEIGHTS[f.severity], 0));
  return { score, findings, urlCount: urls.length, hasHeaders: HEADER_LINE.test(raw), senderVerified: isSenderVerified(raw), fakeEmployer: jobScam.impersonated };
}