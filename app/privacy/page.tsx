import type { Metadata } from "next";
import Link from "next/link";
import { REPO_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacy | DecoyMail",
  description: "What DecoyMail does with the emails you paste, in simple words.",
  alternates: { canonical: "/privacy" },
};

const linkStyle = "text-sky-400 underline";

function Outside({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={linkStyle}>
      {children}
    </a>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-xl font-semibold">{title}</h2>
      <div className="space-y-2 text-slate-300">{children}</div>
    </section>
  );
}

// Keep this page true: if the app starts saving or sending something new, change it here too.
export default function PrivacyPage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 space-y-8 px-4 py-12">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Privacy</h1>
        <p className="text-slate-400">What happens to your data on DecoyMail, in simple words. Last updated: 23 December 2026.</p>
      </header>

      <div className="space-y-2 rounded-md border border-amber-700 bg-amber-950/40 p-4">
        <p className="font-semibold text-amber-300">Please read this first</p>
        <p>
          When you scan an email, its text is sent to Google&apos;s Gemini AI. Google may use it to improve its products, and
          people who work for Google may read it. Before you scan, remove OTPs, passwords, account numbers, card numbers and
          anything else you want to keep private.
        </p>
      </div>

      <Section title="The email you scan">
        <p>
          The text goes to our server, which checks it and sends it to Google Gemini for the AI report. For a very long email,
          Gemini gets only the beginning and the end.
        </p>
        <p>DecoyMail has no database. We do not save the emails you scan or their results.</p>
        <p>
          Google handles the text under its own rules. We use the free version of Gemini, and Google asks people not to send
          sensitive or personal information to it. See the <Outside href="https://ai.google.dev/gemini-api/terms">Gemini API terms</Outside>.
        </p>
      </Section>

      <Section title="What stays in your browser">
        <p>
          &ldquo;My accounts&rdquo; (the banks and apps you use, your name, last 4 digits) and &ldquo;My real emails&rdquo; are saved
          only in the browser you use. We never send them to our server or to Google.
        </p>
        <p>
          They stay there after you log out. On a shared computer, clear them on the scan page, or clear this site&apos;s data in
          your browser settings.
        </p>
      </Section>

      <Section title="Your login">
        <p>
          Login is handled by a company called Clerk. It keeps the details you sign up with, such as your email address, and uses
          cookies to keep you logged in. We can see these account details. See{" "}
          <Outside href="https://clerk.com/legal/privacy">Clerk&apos;s privacy policy</Outside>.
        </p>
      </Section>

      <Section title="Visitor count">
        <p>
          The site runs on Vercel. We use Vercel Web Analytics to count visits. It records the page, the time, the site you came
          from, your rough location, and your device and browser type. It does not use cookies, and it never gets the emails you
          paste. See <Outside href="https://vercel.com/docs/analytics/privacy-policy">what Vercel collects</Outside>.
        </p>
      </Section>

      <Section title="Questions, or want your account deleted?">
        <p>
          Write to us on <Outside href={`${REPO_URL}/issues`}>our GitHub page</Outside>. Everyone can read what you write there, so
          do not include private details.
        </p>
      </Section>

      <p>
        <Link href="/scan" className={linkStyle}>Scan an email</Link>
      </p>
    </main>
  );
}
