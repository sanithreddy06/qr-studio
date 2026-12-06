"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Database, LoaderCircle, Repeat2, ShieldCheck, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/controls";
import { Input } from "@/components/ui/input";
import { checkRedirectDestination } from "@/lib/security/url";
import { listDynamicRefs, saveDynamicRef, type DynamicCodeRef } from "@/lib/storage/local";
import { REPO_URL } from "@/lib/utils";
import { ApiError, dynamicApi } from "./api";
import { DynamicCard } from "./dynamic-card";

const POINTS = [
  { icon: Repeat2, title: "Change it any time", body: "Print once, update the destination whenever you like." },
  { icon: ShieldCheck, title: "No account needed", body: "A secret key in this browser lets you manage your codes." },
  { icon: Sparkles, title: "Private scan counts", body: "See how often it's scanned. No personal data is tracked." },
];

export function DynamicView() {
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [refs, setRefs] = useState<DynamicCodeRef[] | null>(null);
  const [destination, setDestination] = useState("");
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const refresh = useCallback(() => void listDynamicRefs().then(setRefs), []);

  useEffect(() => {
    dynamicApi
      .status()
      .then((s) => setConfigured(s.configured))
      .catch(() => setConfigured(false));
    refresh();
  }, [refresh]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = checkRedirectDestination(destination);
    if (!check.ok) {
      setError(check.reason);
      return;
    }
    setError(null);
    setCreating(true);
    try {
      const { link, token } = await dynamicApi.create(check.url, title.trim());
      await saveDynamicRef({ slug: link.slug, token, title: link.title, createdAt: Date.now() });
      setDestination("");
      setTitle("");
      refresh();
      toast.success("Dynamic code created", {
        description: "It's saved in this browser. Copy its management link to manage it elsewhere.",
      });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="mb-8 max-w-2xl">
        <p className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-2.5 py-1 text-[12px] font-medium text-accent">
          Dynamic QR
        </p>
        <h1 className="text-[28px] font-semibold tracking-[-0.02em]">Codes you can edit after printing</h1>
        <p className="mt-1.5 text-[14.5px] leading-relaxed text-muted-foreground">
          A dynamic QR code points to a short QR Studio link. You can change where that link goes at any time, without
          reprinting the code.
        </p>
      </div>

      <div className="mb-8 grid gap-3 sm:grid-cols-3">
        {POINTS.map((p) => (
          <div key={p.title} className="rounded-2xl border border-border bg-surface/60 p-4">
            <p.icon className="mb-2.5 size-4 text-muted-foreground" />
            <p className="text-[14px] font-medium">{p.title}</p>
            <p className="mt-0.5 text-[13px] leading-snug text-muted-foreground">{p.body}</p>
          </div>
        ))}
      </div>

      {configured === null ? (
        <div className="h-40 animate-pulse rounded-2xl bg-surface-muted" />
      ) : !configured ? (
        <div className="rounded-2xl border border-border bg-surface p-6 shadow-card">
          <div className="flex gap-3.5">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface-muted">
              <Database className="size-4" />
            </span>
            <div>
              <h2 className="text-[16px] font-semibold tracking-tight">
                Dynamic codes aren&apos;t switched on here yet
              </h2>
              <p className="mt-1.5 max-w-xl text-[14px] leading-relaxed text-muted-foreground">
                This deployment hasn&apos;t been connected to its database, so editable codes can&apos;t be created
                right now. Every static QR type, the design studio, exports and bulk generation work fully.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button asChild>
                  <Link href="/">
                    Create a static QR <ArrowRight />
                  </Link>
                </Button>
                <Button asChild variant="outline">
                  <a href={`${REPO_URL}/blob/main/docs/DYNAMIC_QR.md`} target="_blank" rel="noopener noreferrer">
                    Setup guide
                  </a>
                </Button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <form onSubmit={create} className="rounded-2xl border border-border bg-surface p-5 shadow-card" noValidate>
          <h2 className="mb-4 text-[15px] font-semibold tracking-tight">Create a dynamic code</h2>
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px]">
            <div className="grid gap-1.5">
              <Label htmlFor="dyn-dest">Destination URL</Label>
              <Input
                id="dyn-dest"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder="example.com/spring-menu"
                inputMode="url"
                spellCheck={false}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? "dyn-err" : undefined}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="dyn-title">
                Name <span className="font-normal text-subtle-foreground">Optional</span>
              </Label>
              <Input
                id="dyn-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Table tent"
                maxLength={80}
              />
            </div>
          </div>
          {error && (
            <p id="dyn-err" role="alert" className="mt-2 text-[12.5px] text-danger">
              {error}
            </p>
          )}
          <Button type="submit" className="mt-4" disabled={creating || !destination.trim()}>
            {creating ? <LoaderCircle className="animate-spin" /> : null} Create dynamic code
          </Button>
        </form>
      )}

      {refs && refs.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-3 text-[15px] font-semibold tracking-tight">Your dynamic codes</h2>
          <div className="grid gap-3">
            {refs.map((r) => (
              <DynamicCard key={r.slug} refInfo={r} onRemoved={refresh} />
            ))}
          </div>
          <p className="mt-4 text-[12.5px] text-muted-foreground">
            These are remembered by this browser. Use each code&apos;s management link to open it on another device.
          </p>
        </section>
      )}
    </div>
  );
}

export function ManageView() {
  const [state, setState] = useState<
    { status: "loading" } | { status: "error"; message: string } | { status: "ok"; ref: DynamicCodeRef }
  >({ status: "loading" });

  const router = useRouter();
  useEffect(() => {
    // The slug and token arrive in the URL fragment, which never reaches the server.
    const m = /^#([A-Za-z0-9]{6,12})\.([A-Za-z0-9_-]{43})$/.exec(window.location.hash);
    const load = async () => {
      if (!m) throw new ApiError("This management link is incomplete. Copy the whole link and try again.", 400);
      const [, slug, token] = m;
      // Remove the secret from the address bar and browser history.
      history.replaceState(null, "", window.location.pathname);
      const { link } = await dynamicApi.get(slug, token);
      const ref = { slug, token, title: link.title, createdAt: Date.now() };
      await saveDynamicRef(ref);
      return ref;
    };
    load()
      .then((ref) => setState({ status: "ok", ref }))
      .catch((err: ApiError) =>
        setState({
          status: "error",
          message:
            err.status === 400 || err.status === 503
              ? err.message
              : "This link isn't valid anymore. The code may have been deleted.",
        }),
      );
  }, []);

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <h1 className="text-[24px] font-semibold tracking-[-0.02em]">Manage dynamic code</h1>
      <div className="mt-6">
        {state.status === "loading" && <div className="h-40 animate-pulse rounded-2xl bg-surface-muted" />}
        {state.status === "error" && (
          <p className="rounded-xl bg-danger-soft px-4 py-3 text-[14px] text-danger">{state.message}</p>
        )}
        {state.status === "ok" && (
          <>
            <p className="mb-4 text-[14px] text-muted-foreground">
              Access saved to this browser. You&apos;ll also find this code under Dynamic.
            </p>
            <DynamicCard refInfo={state.ref} onRemoved={() => router.push("/dynamic")} />
          </>
        )}
      </div>
    </div>
  );
}
