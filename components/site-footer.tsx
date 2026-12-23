import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="border-t border-slate-800 bg-slate-950 px-4 py-4 text-center text-sm text-slate-400">
      <Link href="/privacy" className="underline hover:text-slate-200">
        Privacy: what happens to your emails
      </Link>
    </footer>
  );
}
