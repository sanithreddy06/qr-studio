import type { Metadata } from "next";
import { Suspense } from "react";
import { MessagePage } from "@/components/layout/message-page";

export const metadata: Metadata = { title: "Link unavailable", robots: { index: false } };

const COPY = {
  missing: {
    title: "This QR link doesn't exist",
    body: "The code may have been deleted by its owner, or the link was mistyped.",
  },
  disabled: {
    title: "This QR code is paused",
    body: "Its owner has temporarily turned it off. Try again later, or contact whoever shared it.",
  },
  offline: {
    title: "This link is temporarily unavailable",
    body: "We couldn't reach the redirect service. Please try scanning again in a moment.",
  },
} as const;

async function Content({ searchParams }: { searchParams: Promise<{ reason?: string }> }) {
  const { reason } = await searchParams;
  const copy = COPY[(reason as keyof typeof COPY) ?? "missing"] ?? COPY.missing;
  return (
    <MessagePage eyebrow="Dynamic QR" title={copy.title}>
      <p>{copy.body}</p>
    </MessagePage>
  );
}

export default function Page({ searchParams }: PageProps<"/unavailable">) {
  return (
    <Suspense
      fallback={
        <MessagePage title="Link unavailable" action={null}>
          {" "}
        </MessagePage>
      }
    >
      <Content searchParams={searchParams as Promise<{ reason?: string }>} />
    </Suspense>
  );
}
