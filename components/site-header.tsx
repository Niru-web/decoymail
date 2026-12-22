"use client";
import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SignInButton, SignOutButton, SignUpButton, UserButton, useAuth } from "@clerk/nextjs";
import { Logo } from "@/components/logo";
import { Button, buttonVariants } from "@/components/ui/button";

// Hidden on the scan page itself, where clicking it would do nothing
function ScanLink() {
  const pathname = usePathname();
  if (pathname.startsWith("/scan")) return null;
  return (
    <Link href="/scan" className={buttonVariants({ variant: "ghost" })}>
      Scan an email
    </Link>
  );
}

export function SiteHeader() {
  const { isLoaded, isSignedIn } = useAuth();

  return (
    <header className="border-b border-slate-800 bg-slate-950">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="flex items-center gap-2 text-lg font-bold">
          <Logo className="size-7" />
          DecoyMail
        </Link>
        <nav className="flex items-center gap-2">
          {isLoaded && isSignedIn && (
            <>
              <Suspense>
                <ScanLink />
              </Suspense>
              <SignOutButton redirectUrl="/">
                <Button variant="outline">Log out</Button>
              </SignOutButton>
              <UserButton />
            </>
          )}
          {isLoaded && !isSignedIn && (
            <>
              <SignInButton mode="redirect">
                <Button variant="ghost">Log in</Button>
              </SignInButton>
              <SignUpButton mode="redirect">
                <Button>Sign up</Button>
              </SignUpButton>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
