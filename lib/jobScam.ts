import type { Finding } from "./analyzer.ts";

// Job scams: "You are shortlisted for a TATA job" sent from an address that is not TATA's.
// This is checked here and not only by the AI, so the same email always gets the same warning.

type Company = { name: string; words: string; domains: string[] };

// Companies whose names are used in fake job offers → the domains they really own.
// Free mail like gmail.com must never be in this list.
const COMPANIES: Company[] = [
  { name: "TCS", words: "tcs|tata consultancy(?: services)?", domains: ["tcs.com", "tata.com"] },
  {
    name: "TATA",
    words: "tata",
    domains: [
      "tata.com", "tcs.com", "tatamotors.com", "tatasteel.com", "tatapower.com", "tataelectronics.com",
      "tatacommunications.com", "tatatechnologies.com", "tataelxsi.com", "tataelxsi.co.in", "tatacapital.com",
      "tatachemicals.com", "tataconsumer.com", "tataaia.com", "tataaig.com", "tataprojects.com",
      "tataautocomp.com", "tatainternational.com", "tatadigital.com", "tataplay.com", "tata1mg.com",
      "titan.co.in", "airindia.com",
    ],
  },
  { name: "Infosys", words: "infosys", domains: ["infosys.com", "infosysbpm.com"] },
  { name: "Wipro", words: "wipro", domains: ["wipro.com"] },
  { name: "HCL", words: "hcl(?: ?tech(?:nologies)?)?", domains: ["hcltech.com", "hcl.com"] },
  { name: "Tech Mahindra", words: "tech mahindra", domains: ["techmahindra.com"] },
  { name: "Mahindra", words: "mahindra", domains: ["mahindra.com", "techmahindra.com"] },
  { name: "LTIMindtree", words: "lti ?mindtree", domains: ["ltimindtree.com", "ltm.com"] },
  { name: "L&T", words: "l ?& ?t|larsen (?:&|and) toubro", domains: ["larsentoubro.com", "ltts.com", "ltimindtree.com", "ltm.com"] },
  { name: "Reliance", words: "reliance|jio", domains: ["ril.com", "jio.com", "jiobp.com"] },
  { name: "Adani", words: "adani", domains: ["adani.com"] },
  { name: "Accenture", words: "accenture", domains: ["accenture.com"] },
  { name: "Cognizant", words: "cognizant", domains: ["cognizant.com"] },
  { name: "Capgemini", words: "capgemini", domains: ["capgemini.com"] },
  { name: "Deloitte", words: "deloitte", domains: ["deloitte.com"] },
  { name: "IBM", words: "ibm", domains: ["ibm.com"] },
  { name: "Google", words: "google", domains: ["google.com"] },
  { name: "Microsoft", words: "microsoft", domains: ["microsoft.com"] },
  { name: "Amazon", words: "amazon", domains: ["amazon.com", "amazon.in", "amazon.jobs"] },
  { name: "Flipkart", words: "flipkart", domains: ["flipkart.com"] },
  { name: "Air India", words: "air india", domains: ["airindia.com"] },
  { name: "IndiGo", words: "indigo airlines?|indigo", domains: ["goindigo.in"] },
];

// Places that send real job emails for many companies: job sites, hiring tools and colleges
const JOB_SENDERS = [
  "naukri.com", "indeed.com", "indeedemail.com", "indeedmail.com", "linkedin.com", "foundit.in", "internshala.com",
  "unstop.com", "apna.co", "shine.com", "timesjobs.com", "glassdoor.com", "instahyre.com", "cutshort.io",
  "wellfound.com", "hirist.tech", "hirist.com", "iimjobs.com", "joinsuperset.com",
  "myworkday.com", "greenhouse.io", "greenhouse-mail.io", "lever.co", "smartrecruiters.com", "icims.com",
  "successfactors.com", "successfactors.eu", "taleo.net", "ashbyhq.com", "eightfold.ai",
  "hackerrank.com", "hackerearth.com", "mettl.com", "myamcat.com",
  "ac.in", "edu.in", "edu", "gov.in", "nic.in",
];

const JOB_WORD =
  /\b(?:jobs?|hiring|vacanc(?:y|ies)|recruit(?:ment|ing|er|ers)|careers?|interviews?|short-?listed|selected|job offer|offer letter|off[- ]campus|walk-?in|salary|lpa|hr (?:team|department|manager|executive))\b/gi;
// Shops and banks also write "selected items" or "salary account", so one of these must be there too
const REAL_JOB_WORD =
  /\b(?:jobs?|hiring|vacanc(?:y|ies)|recruit(?:ment|ing|er|ers)|interviews?|short-?listed|offer letter|off[- ]campus|walk-?in)\b/i;
const NEAR = 100; // letters between the job word and the company name

// "Google Meet", "Microsoft Teams": a tool, not the employer
const PRODUCT =
  "(?!\\s+(?:meet|forms?|play|maps|drive|docs|sheets|calendar|chat|chrome|cloud|account|teams|office|word|excel|azure|365|web services|aws|gift|prime|pay))(?!\\.\\w)";
// "Our clients include TCS", "2 years of experience at Infosys": not the one offering the job
const NOT_EMPLOYER =
  /\b(?:clients?|customers?|partners?|such as|(?:companies|brands|firms) like|ex|former(?:ly)?|experience|worked|working|alumni|competitors?)\b[^.!?]{0,40}$/i;

// "You have been shortlisted", "your profile is selected"
const PICKED =
  /\b(?:you|your (?:profile|resume|cv|application|candidature))\b(?:(?!\b(?:not|if|unfortunately|friends?)\b)[^.!?]){0,60}?\b(?:short-?listed|selected|chosen)\b/i;
const CONDITION = /\b(?:if|once|when|unless|whether|in case)\b[^.!?,]*$/i;
const BIG_PAY =
  /\b(?:high|huge|attractive|handsome|excellent|best|lucrative)\s+(?:salary|package|pay|income)\b|\bsalary\b[^.!?]{0,30}(?:₹|\brs\b|\binr\b|\d)|\d\s*(?:lpa|lakhs?)\b/i;
const RUSH =
  /\b(?:at the earliest|don[’']?t miss|do not miss|apply (?:now|today|immediately)|hurry|limited (?:seats|slots|vacancies|openings)|last chance|within \d+ hours|immediately|urgent(?:ly)?)\b/i;
const FEE =
  /\b(?:(?:registration|processing|security|training|joining|application|interview|verification|documentation|refundable|laptop|uniform)\s+(?:\w+\s+)?(?:fees?|deposit|charges?|amount)|refundable deposit)\b/gi;
// "We never ask for a registration fee" is safe advice
const NO_FEE = /\b(?:never|no|not|don[’']?t|doesn[’']?t|without|free|zero|beware|fake|fraud\w*|scam\w*)\b[^.!?]*$/i;
const NO_FEE_AFTER = /^[^.!?]{0,30}\b(?:not (?:required|needed|charged)|never)\b/i;

const isOn = (host: string, domains: string[]) => domains.some((d) => host === d || host.endsWith("." + d));

// The "From:" header, or the "Name <address>" line you get when copying from the normal Gmail page
export function senderAddress(raw: string): string | null {
  const from = raw.match(/^From:.*?([\w.+-]+@[\w.-]+\w)/im)?.[1];
  if (from) return from.toLowerCase();
  for (const line of raw.split(/\r?\n/).filter((l) => l.trim()).slice(0, 12)) {
    if (/^\s*(?:to|cc|bcc|reply-to)\b/i.test(line)) continue;
    const m = line.match(/<\s*([\w.+-]+@[\w.-]+\w)\s*>/) ?? line.match(/^\s*([\w.+-]+@[\w.-]+\w)\s*$/);
    if (m) return m[1].toLowerCase();
  }
  return null;
}

// Which company does this email offer a job at?
function jobCompany(sentences: string[]): Company | null {
  for (const s of sentences) {
    const jobs = [...s.matchAll(JOB_WORD)].map((m) => m.index);
    if (!jobs.length) continue;
    for (const c of COMPANIES)
      for (const m of s.matchAll(new RegExp(`(?<![\\w@./])(?:${c.words})(?![\\w@])${PRODUCT}`, "gi")))
        if (jobs.some((j) => Math.abs(j - m.index) <= NEAR) && !NOT_EMPLOYER.test(s.slice(0, m.index))) return c;
  }
  return null;
}

export type JobScam = {
  findings: Finding[];
  // Set when a company's name is used from an address that is not theirs
  impersonated: { company: string; sender: string } | null;
};

export function checkJobScam(raw: string): JobScam {
  const findings: Finding[] = [];
  const sentences = raw
    .replace(/https?:\/\/\S+/gi, " ")
    .split(/\n\s*\n|[.!?](?=\s|$)|\n(?=[\w-]+:)/)
    .map((s) => s.replace(/\s+/g, " ").trim());
  const text = sentences.join(". ");

  if (!REAL_JOB_WORD.test(text)) return { findings, impersonated: null };

  const sender = senderAddress(raw);
  const host = sender?.split("@")[1] ?? "";
  const picked = sentences.some((s) => {
    const m = s.match(PICKED);
    return !!m && !CONDITION.test(s.slice(0, m.index));
  });
  const invited = picked || RUSH.test(text) || /\bapply\b/i.test(text);
  const company = invited ? jobCompany(sentences) : null;
  const trusted = !!host && (isOn(host, JOB_SENDERS) || (!!company && isOn(host, company.domains)));

  let impersonated: JobScam["impersonated"] = null;
  if (company && !trusted) {
    if (sender) {
      impersonated = { company: company.name, sender };
      findings.push({
        label: `Job offer uses ${company.name}'s name, but the sender is not ${company.name}`,
        detail: `Sent from ${sender}. Look for the job on ${company.name}'s own careers page.`,
        severity: picked ? "high" : "medium",
      });
    } else {
      findings.push({
        label: `Job offer uses ${company.name}'s name, but the sender's address is missing`,
        detail: `Check that the address really belongs to ${company.name}, or paste the email again with the sender's address.`,
        severity: "medium",
      });
    }
  }

  // Each of these is normal in a real job email. All three together is how scams are written.
  if (!trusted && picked && BIG_PAY.test(text) && RUSH.test(text))
    findings.push({
      label: "Typical job scam wording",
      detail: "You are already selected, the pay is high and you must act fast",
      severity: "medium",
    });

  // No exception for known senders here: a real job never costs money
  for (const s of sentences) {
    const fee = [...s.matchAll(FEE)].find(
      (m) => !NO_FEE.test(s.slice(0, m.index)) && !NO_FEE_AFTER.test(s.slice(m.index + m[0].length))
    );
    if (!fee) continue;
    findings.push({ label: "Asks you to pay for a job", detail: fee[0], severity: "high" });
    break;
  }

  return { findings, impersonated };
}
