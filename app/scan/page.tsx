"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@clerk/nextjs";
import { EMPTY_PROFILE, LIFE_BRANDS, checkMyLife, type LifeProfile } from "@/lib/myLife";
import { readableEmail } from "@/lib/readableEmail";
import { compareWithReal, type RealEmail } from "@/lib/realEmail";
import { whatSenderKnows } from "@/lib/senderKnows";
import { UNVERIFIED, type AiReport } from "@/lib/verdict";
import { SenderKnowsResult } from "@/components/sender-knows";
import { RealEmailResult, RealEmailVault } from "@/components/real-email";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";

type Finding = { label: string; detail: string; severity: "low" | "medium" | "high" };
type Contradiction = {
  type: string;
  emailAsks: string;
  officialSays: string;
  sourceName: string;
  sourceUrl: string;
};
type Result = {
  score: number;
  findings: Finding[];
  hasHeaders: boolean;
  bankSaysNo: { brand: string; contradictions: Contradiction[] } | null;
  nextMoves: { scam: string; matched: string[]; moves: { step: string; tip: string }[] } | null;
  ai: AiReport | null;
  aiError?: string;
};

const sevColor = { low: "bg-yellow-500", medium: "bg-orange-500", high: "bg-red-600" };

const verdictColor: Record<string, string> = {
  Phishing: "bg-red-600",
  Suspicious: "bg-orange-500",
  [UNVERIFIED]: "bg-amber-500",
  Safe: "bg-green-600",
};

const scoreColor = (s: number) =>
  s >= 60 ? "bg-red-600" : s >= 30 ? "bg-orange-500" : "bg-green-600";

const SAMPLES = {
  phishing: `From: PayPal Security <security@paypal-support.com>
Reply-To: help.desk.verify@gmail.com
Subject: URGENT: Your account will be suspended
Authentication-Results: mx.google.com; spf=fail; dkim=fail; dmarc=fail

Dear customer, we detected unusual activity. Verify your account immediately
or your account will be closed. Click here: http://185.23.44.10/paypal/login
Or use https://bit.ly/3xYzAbc`,
  sbiKyc: `From: SBI Alerts <alerts@onlinesbi-kyc.in>
Subject: Your SBI account will be blocked today

Dear Customer, your KYC has expired and your YONO account will be blocked
within 24 hours. Update your KYC immediately at https://sbi-kyc-update.in/verify
and enter the OTP sent to your mobile to confirm. Keep your PAN card ready.`,
  suspicious: `From: Amazon Rewards <rewards@amaz0n-offers.net>
Subject: You have won a prize!

Congratulations! Claim your gift card within 24 hours using this
limited time link: https://tinyurl.com/amzn-gift`,
  safe: `From: Priya <priya@gmail.com>
Subject: Notes for tomorrow
Authentication-Results: mx.google.com; spf=pass; dkim=pass; dmarc=pass

Hi Niru, sharing the DBMS notes for tomorrow's class. See you!`,
};

const inputStyle =
  "block w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 placeholder:text-slate-500";

export default function Home() {
  const [email, setEmail] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [analyzed, setAnalyzed] = useState("");
  const [profile, setProfile] = useState<LifeProfile>(EMPTY_PROFILE);
  const [realEmails, setRealEmails] = useState<RealEmail[]>([]);
  const [showProfile, setShowProfile] = useState(false);

  const { userId } = useAuth();
  // Each account gets its own profile. It lives only in this browser, never on the server.
  // The keys keep the old site name so details people already saved still load.
  const profileKey = userId ? `phishguard-life-${userId}` : "phishguard-life";
  const realKey = userId ? `phishguard-real-${userId}` : "phishguard-real";

  useEffect(() => {
    try {
      const saved = localStorage.getItem(profileKey);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time load from localStorage
      setProfile(saved ? { ...EMPTY_PROFILE, ...JSON.parse(saved) } : EMPTY_PROFILE);
    } catch {}
  }, [profileKey]);

  useEffect(() => {
    let saved: RealEmail[] = [];
    try {
      saved = JSON.parse(localStorage.getItem(realKey) ?? "[]");
    } catch {}
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time load from localStorage
    setRealEmails(saved);
  }, [realKey]);

  function updateRealEmails(next: RealEmail[]) {
    setRealEmails(next);
    localStorage.setItem(realKey, JSON.stringify(next));
  }

  function updateProfile(next: LifeProfile) {
    setProfile(next);
    localStorage.setItem(profileKey, JSON.stringify(next));
  }

  const toggleBrand = (id: string) =>
    updateProfile({
      ...profile,
      brands: profile.brands.includes(id) ? profile.brands.filter((b) => b !== id) : [...profile.brands, id],
    });

  const lifeMismatches = result ? checkMyLife(analyzed, profile) : [];

  const comparison = result ? compareWithReal(analyzed, realEmails) : null;

  const senderKnows = result ? whatSenderKnows(analyzed, profile) : null;

  const unverified = result?.ai?.verdict === UNVERIFIED;
  const nothingFound = !!result && !result.findings.length && !result.bankSaysNo && !lifeMismatches.length;

  // A full email can be over 1 MB, which freezes the text box. Swap in the short,
  // readable version before the browser tries to show it.
  function pasteEmail(e: React.ClipboardEvent<HTMLTextAreaElement>) {
    const pasted = e.clipboardData.getData("text");
    const readable = readableEmail(pasted);
    if (readable === pasted) return; // normal text: let the browser paste it
    e.preventDefault();
    setEmail(readable);
  }

  async function analyze() {
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const readable = readableEmail(email);
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: readable }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error ?? "Something went wrong.");
      else {
        setResult(data);
        setAnalyzed(readable);
      }
    } catch {
      setError("Could not reach the analysis server. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 px-6 py-12">
      <div className="mx-auto max-w-3xl space-y-8">
        <header className="text-center space-y-3">
          <h1 className="flex items-center justify-center gap-3 text-4xl font-bold">
            <Logo className="size-12" />
            DecoyMail
          </h1>
          <p className="text-slate-400">
            AI-powered email threat analysis. Paste a suspicious email, including headers, to get an instant risk report.
          </p>
        </header>

        <Card className="bg-slate-900 border-slate-800">
          <CardContent className="pt-6 space-y-4">
            <div className="flex flex-wrap gap-2 text-sm">
              <span className="text-slate-400 self-center">Try a sample:</span>
              <Button variant="outline" size="sm" onClick={() => setEmail(SAMPLES.phishing)}>🔴 Phishing</Button>
              <Button variant="outline" size="sm" onClick={() => setEmail(SAMPLES.sbiKyc)}>🏦 SBI KYC</Button>
              <Button variant="outline" size="sm" onClick={() => setEmail(SAMPLES.suspicious)}>🟠 Suspicious</Button>
              <Button variant="outline" size="sm" onClick={() => setEmail(SAMPLES.safe)}>🟢 Safe</Button>
            </div>
            <div className="rounded-md border border-slate-800 p-3 text-sm">
              <button
                type="button"
                onClick={() => setShowProfile(!showProfile)}
                className="flex w-full items-center justify-between text-left text-slate-100"
              >
                <span>
                  👤 <span className="font-medium">My accounts</span>{" "}
                  <span className="text-slate-400">
                    {profile.brands.length
                      ? `(${profile.brands.length} selected)`
                      : "(tap to set up: catches fakes from banks you don't use)"}
                  </span>
                </span>
                <span className="text-slate-500">{showProfile ? "▲" : "▼"}</span>
              </button>
              {showProfile && (
                <div className="mt-3 space-y-3">
                  <p className="text-slate-400">Which banks and apps do you really use? Saved only in this browser, never uploaded.</p>
                  <div className="flex flex-wrap gap-2">
                    {LIFE_BRANDS.map((b) => {
                      const on = profile.brands.includes(b.id);
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => toggleBrand(b.id)}
                          className={`rounded-full border px-3 py-1 ${on ? "border-green-600 bg-green-900/50 text-green-300" : "border-slate-700 text-slate-400"}`}
                        >
                          {on ? "✓ " : ""}{b.label}
                        </button>
                      );
                    })}
                  </div>
                  <div className="grid gap-3 border-t border-slate-800 pt-3 sm:grid-cols-2">
                    <p className="text-slate-400 sm:col-span-2">
                      Your real bank knows these. We check if the email knows them too. Never type your full account number.
                    </p>
                    <label className="space-y-1 text-slate-300">
                      <span>Your name</span>
                      <input
                        value={profile.name}
                        maxLength={60}
                        autoComplete="off"
                        onChange={(e) => updateProfile({ ...profile, name: e.target.value })}
                        placeholder="As your bank writes it"
                        className={inputStyle}
                      />
                    </label>
                    {LIFE_BRANDS.filter((b) => b.bank && profile.brands.includes(b.id)).map((b) => (
                      <label key={b.id} className="space-y-1 text-slate-300">
                        <span>{b.label} account, last 4 digits</span>
                        <input
                          value={profile.last4[b.id] ?? ""}
                          inputMode="numeric"
                          autoComplete="off"
                          // Even if a full number is pasted, only the last 4 digits are kept
                          onChange={(e) =>
                            updateProfile({
                              ...profile,
                              last4: { ...profile.last4, [b.id]: e.target.value.replace(/\D/g, "").slice(-4) },
                            })
                          }
                          placeholder="1234"
                          className={inputStyle}
                        />
                      </label>
                    ))}
                  </div>
                  <label className="flex items-center gap-2 text-slate-300">
                    <input
                      type="checkbox"
                      checked={profile.expectingParcel}
                      onChange={(e) => updateProfile({ ...profile, expectingParcel: e.target.checked })}
                    />
                    I&apos;m expecting a parcel / delivery right now
                  </label>
                </div>
              )}
            </div>
            <RealEmailVault saved={realEmails} onChange={updateRealEmails} />
            <Textarea
              rows={12}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onPaste={pasteEmail}
              aria-describedby="scan-privacy"
              placeholder="Paste the full email here (Gmail: ⋮ → Show original → Copy to clipboard)"
              className="bg-slate-950 border-slate-700 font-mono text-sm text-slate-100"
            />
            <p id="scan-privacy" className="rounded-md border border-amber-700 bg-amber-950/40 p-3 text-sm">
              ⚠️ <span className="font-semibold">Remove OTPs, passwords and account numbers before you scan.</span> This text is
              sent to Google&apos;s AI, and people at Google may read it.{" "}
              <Link href="/privacy" className="text-sky-400 underline">Privacy</Link>
            </p>
            <Button onClick={analyze} disabled={loading || !email.trim()} className="w-full">
              {loading ? "Analyzing..." : "Analyze Email"}
            </Button>
            {error && <p className="text-red-400 text-sm">{error}</p>}
          </CardContent>
        </Card>

        {result && (
          <div className="space-y-6">
            <Card className="bg-slate-900 border-slate-800 text-slate-100">
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span>Risk Score: {result.score}/100</span>
                  {result.ai && (
                    <Badge className={`text-base ${verdictColor[result.ai.verdict] ?? "bg-slate-600"}`}>
                      {unverified ? "⚠ Check the sender" : result.ai.verdict}
                    </Badge>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-3 w-full rounded-full bg-slate-800">
                  <div
                    className={`h-3 rounded-full transition-all ${scoreColor(result.score)}`}
                    style={{ width: `${Math.max(result.score, 3)}%` }}
                  />
                </div>
              </CardContent>
            </Card>

            {senderKnows && <SenderKnowsResult knows={senderKnows} />}

            {comparison && <RealEmailResult comparison={comparison} />}

            {(unverified || !result.hasHeaders) && (
              <Card className={`bg-slate-900 text-slate-100 ${unverified ? "border-amber-600" : "border-sky-900"}`}>
                <CardHeader>
                  <CardTitle>{unverified ? "⚠️ We don't know who sent this" : "ℹ️ Sender not checked"}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <p>
                    {!unverified
                      ? "This score is only for the message text. The email headers are missing, so we could not check who really sent it."
                      : `${nothingFound ? "We found nothing wrong in the text, but a" : "A"} scammer can copy a real email word for word. Check the sender before you click anything.`}
                  </p>
                  {!/^Authentication-Results:/im.test(analyzed) && (
                    <p className="text-slate-400">
                      For a full check in Gmail on a computer: open the email → ⋮ → Show original → Copy to clipboard, then paste it here.
                    </p>
                  )}
                </CardContent>
              </Card>
            )}

            {lifeMismatches.length > 0 && (
              <Card className="bg-slate-900 border-fuchsia-900 text-slate-100">
                <CardHeader>
                  <CardTitle>🙅 This doesn&apos;t match YOUR life</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {lifeMismatches.map((m, i) => (
                    <p key={i} className="rounded-md border border-fuchsia-900 bg-fuchsia-950/40 p-3 text-sm">
                      <span className="font-semibold">{m.label}:</span> {m.reason}
                    </p>
                  ))}
                  <p className="text-xs text-slate-500">Based on &ldquo;My accounts&rdquo;, which is saved only on this device.</p>
                </CardContent>
              </Card>
            )}

            {result.bankSaysNo && (
              <Card className="bg-slate-900 border-red-900 text-slate-100">
                <CardHeader>
                  <CardTitle>🏦 {result.bankSaysNo.brand === "RBI" ? "Your bank itself says NO" : `${result.bankSaysNo.brand} itself says NO`}</CardTitle>
                  <p className="text-sm text-slate-400">
                    This email asks you to do things the real {result.bankSaysNo.brand === "RBI" ? "bank" : result.bankSaysNo.brand} officially says it never asks for.
                  </p>
                </CardHeader>
                <CardContent className="space-y-4">
                  {result.bankSaysNo.contradictions.map((c, i) => (
                    <div key={i} className="grid gap-2 sm:grid-cols-2">
                      <div className="rounded-md border border-red-900 bg-red-950/40 p-3">
                        <p className="text-xs uppercase text-red-400 mb-1">📧 The email says</p>
                        <p className="font-mono text-sm">&ldquo;{c.emailAsks}&rdquo;</p>
                      </div>
                      <div className="rounded-md border border-green-900 bg-green-950/40 p-3">
                        <p className="text-xs uppercase text-green-400 mb-1">✅ Official guidance</p>
                        <p className="text-sm">{c.officialSays}</p>
                        <a href={c.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-sky-400 underline">
                          Check it yourself: {c.sourceName} ↗
                        </a>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {result.nextMoves && (result.ai ? result.ai.verdict !== "Safe" && !unverified : result.score >= 30) && (
              <Card className="bg-slate-900 border-amber-900 text-slate-100">
                <CardHeader>
                  <CardTitle>🔮 Scammer&apos;s next move</CardTitle>
                  <p className="text-sm text-slate-400">
                    This looks like a <span className="text-amber-400 font-medium">{result.nextMoves.scam}</span>. These scams follow a script. Here&apos;s what usually happens next, so you&apos;re ready.
                  </p>
                </CardHeader>
                <CardContent className="space-y-4">
                  {result.ai?.nextMove && (
                    <p className="rounded-md border border-amber-900 bg-amber-950/40 p-3 text-sm">
                      🤖 <span className="font-medium">For this email:</span> {result.ai.nextMove}
                    </p>
                  )}
                  <ol className="space-y-3">
                    {result.nextMoves.moves.map((m, i) => (
                      <li key={i} className="flex gap-3">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-600 text-xs font-bold">{i + 1}</span>
                        <div>
                          <p className="font-medium">{m.step}</p>
                          <p className="text-sm text-green-400">🛡️ {m.tip}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                  <p className="text-xs text-slate-500">
                    Already shared something? Call the cybercrime helpline <span className="font-semibold">1930</span> or report at{" "}
                    <a href="https://cybercrime.gov.in" target="_blank" rel="noopener noreferrer" className="text-sky-400 underline">cybercrime.gov.in</a>.
                  </p>
                </CardContent>
              </Card>
            )}

            <Card className="bg-slate-900 border-slate-800 text-slate-100">
              <CardHeader>
                <CardTitle>🔍 Rule Engine Findings ({result.findings.length})</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {result.findings.length === 0 && (
                  <p className="text-slate-400">No rule-based red flags found.</p>
                )}
                {result.findings.map((f, i) => (
                  <div key={i} className="flex items-start gap-3">
                    <Badge className={sevColor[f.severity]}>{f.severity.toUpperCase()}</Badge>
                    <div>
                      <p className="font-medium">{f.label}</p>
                      <p className="text-sm text-slate-400 break-all">{f.detail}</p>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="bg-slate-900 border-slate-800 text-slate-100">
              <CardHeader>
                <CardTitle>🤖 AI Analyst Report</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {!result.ai && <p className="text-slate-400">{result.aiError}</p>}
                {result.ai && (
                  <>
                    <p>{result.ai.summary}</p>
                    <div>
                      <p className="font-semibold mb-1">{unverified ? "What the text says:" : "Why:"}</p>
                      <ul className="list-disc pl-5 text-slate-300">
                        {result.ai.reasons?.map((r, i) => <li key={i}>{r}</li>)}
                      </ul>
                    </div>
                    <div>
                      <p className="font-semibold mb-1">What to do:</p>
                      <ul className="list-disc pl-5 text-slate-300">
                        {result.ai.advice?.map((a, i) => <li key={i}>{a}</li>)}
                      </ul>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        <footer className="text-center text-xs text-slate-500">
          Built by Niranjana Rajendiran · Rule engine + Gemini AI · Results are guidance, not a guarantee.
        </footer>
      </div>
    </main>
  );
}