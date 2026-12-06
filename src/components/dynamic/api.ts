"use client";

import { SITE_URL } from "@/lib/utils";

export interface DynamicLink {
  slug: string;
  destination: string;
  title: string;
  disabled: boolean;
  scanCount: number;
  lastScannedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

async function call<T>(path: string, init: RequestInit & { token?: string } = {}): Promise<T> {
  const { token, ...rest } = init;
  const res = await fetch(path, {
    ...rest,
    headers: {
      ...(rest.body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    cache: "no-store",
  });
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error ?? "Something went wrong.", res.status);
  return data as T;
}

export const dynamicApi = {
  status: () => call<{ configured: boolean }>("/api/dynamic/status"),
  create: (destination: string, title: string) =>
    call<{ link: DynamicLink; token: string }>("/api/dynamic", {
      method: "POST",
      body: JSON.stringify({ destination, title }),
    }),
  get: (slug: string, token: string) => call<{ link: DynamicLink }>(`/api/dynamic/${slug}`, { token }),
  update: (slug: string, token: string, patch: Partial<Pick<DynamicLink, "destination" | "title" | "disabled">>) =>
    call<{ link: DynamicLink }>(`/api/dynamic/${slug}`, { method: "PATCH", token, body: JSON.stringify(patch) }),
  remove: (slug: string, token: string) => call<void>(`/api/dynamic/${slug}`, { method: "DELETE", token }),
};

export const shortUrl = (slug: string) => `${SITE_URL}/r/${slug}`;

export const manageUrl = (slug: string, token: string) =>
  `${typeof window !== "undefined" ? window.location.origin : SITE_URL}/dynamic/manage#${slug}.${token}`;
