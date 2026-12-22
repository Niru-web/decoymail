import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const FEATURES = [
  {
    title: "What does this sender know about you?",
    body: "Your real bank knows your name and account number. We show if the email really has them, or only says \"Dear Customer\".",
  },
  {
    title: "Your real email vs this one",
    body: "Save one real email from your bank. When another email claims to be from the same bank, we put both side by side and show what changed.",
  },
  {
    title: "Rule engine + AI verdict",
    body: "Checks links, look-alike domains (HDFC, ICICI, SBI...), urgency tricks and SPF/DKIM/DMARC, then Gemini AI gives a clear verdict.",
  },
  {
    title: "Bank says NO",
    body: "Shows the bank's own official \"we never ask\" warning right next to what the email is asking you to do.",
  },
  {
    title: "Scammer's next move",
    body: "Predicts what the scammer will try after you click, so you know the trap before you walk into it.",
  },
  {
    title: "This doesn't match YOUR life",
    body: "Tell us which banks and apps you really use. If an email is from a bank you don't use, we flag it.",
  },
];

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-12">
      <section className="space-y-5 text-center">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Is this email a scam?</h1>
        <p className="mx-auto max-w-2xl text-lg text-slate-400">
          Paste any suspicious email and PhishGuard tells you if it is phishing, why, and what to do next.
          Made for India.
        </p>
        <div className="flex justify-center gap-3">
          <Link href="/scan" className={buttonVariants({size: "lg"})}>
              Start scanning
            </Link>
          <Link href="/sign-up" className={buttonVariants({size: "lg", variant: "outline"})}>
              Create free account
            </Link>
        </div>
      </section>

      <section className="mt-14 grid gap-4 sm:grid-cols-2">
        {FEATURES.map((f) => (
          <Card key={f.title}>
            <CardHeader>
              <CardTitle>{f.title}</CardTitle>
            </CardHeader>
            <CardContent className="text-slate-400">{f.body}</CardContent>
          </Card>
        ))}
      </section>
    </main>
  );
}
