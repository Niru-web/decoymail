import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { SITE_URL } from "@/lib/site";
import { VisitorAnalytics } from "@/components/visitor-analytics";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const DESCRIPTION =
  "Free phishing email checker for India. Paste a suspicious email and DecoyMail tells you if it is a scam, why, and what to do next. Checks fake SBI, HDFC and ICICI emails, KYC and OTP scams.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "DecoyMail: is this email a scam?",
  description: DESCRIPTION,
  keywords: ["phishing email checker", "scam email checker India", "fake bank email", "KYC scam", "OTP scam", "DecoyMail"],
  openGraph: {
    type: "website",
    url: "/",
    siteName: "DecoyMail",
    title: "DecoyMail: is this email a scam?",
    description: DESCRIPTION,
    locale: "en_IN",
  },
  twitter: { card: "summary", title: "DecoyMail: is this email a scam?", description: DESCRIPTION },
  // Google Search Console "HTML tag" code. Set GOOGLE_SITE_VERIFICATION in Vercel, then redeploy.
  verification: process.env.GOOGLE_SITE_VERIFICATION
    ? { google: process.env.GOOGLE_SITE_VERIFICATION }
    : undefined,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} dark h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-slate-950 font-sans text-slate-100">
        <ClerkProvider afterSignOutUrl="/" signInUrl="/sign-in" signUpUrl="/sign-up">
          <SiteHeader />
          {children}
          <SiteFooter />
        </ClerkProvider>
        <VisitorAnalytics />
      </body>
    </html>
  );
}
