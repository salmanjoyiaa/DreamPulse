"use client";
import { useEffect } from "react";
import Link from "next/link";
import { Button } from "@dreampulse/ui";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main id="main" className="grid min-h-dvh place-items-center bg-bg px-6">
      <div className="max-w-md text-center">
        <p className="font-mono text-sm text-primary">500</p>
        <h1 className="display mt-2 text-4xl text-fg">Something went wrong.</h1>
        <p className="mt-3 text-muted">We could not load this page. Your time is still being recorded on the desktop app.</p>
        {error.digest ? <p className="mt-4 font-mono text-xs text-faint">Reference {error.digest}</p> : null}
        <div className="mt-8 flex justify-center gap-3">
          <Button onClick={reset}>Try again</Button>
          <Button asChild variant="secondary">
            <Link href="/">Go home</Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
