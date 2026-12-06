"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="mx-auto flex max-w-lg flex-col items-start px-4 py-20 sm:px-6 sm:py-28">
      <p className="mb-3 font-mono text-[12px] tracking-wide text-muted-foreground">Error</p>
      <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.02em]">Something went wrong</h1>
      <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
        An unexpected error interrupted this page. Your saved history and presets are safe in this browser.
      </p>
      <Button className="mt-7" onClick={reset}>
        Try again
      </Button>
    </div>
  );
}
